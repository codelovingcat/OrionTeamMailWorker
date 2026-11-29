import { manualPayloadSchema } from '../lib/manualPayload'
import { Router } from 'express'
import type { Request, Response } from 'express'
import { supabase } from '../lib/supabase'
import { loadEmailSettings } from '../lib/settingsLoader'
import { sendEmail } from '../../src/lib/brevo'
import { wrapWithEmailLayout } from '../../src/lib/templateEngine'

const router = Router()

router.post('/compose/send', async (req: Request, res: Response): Promise<void> => {

  try {
    const parsed = manualPayloadSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Geçersiz mail içeriği veya alıcı sınırı' })
      return
    }
    const body = parsed.data

    // ── Settings ─────────────────────────────────────────
    let settings: Awaited<ReturnType<typeof loadEmailSettings>>
    try {
      settings = await loadEmailSettings(supabase)
    } catch {
      console.error('[composeSend] settings lookup failed')
      res.status(500).json({
        success: false,
        error: 'Ayarlar yüklenemedi'
      })
      return
    }

    if (!settings.enabled) {
      res.status(503).json({ success: false, error: 'Mail sistemi devre dışı' })
      return
    }

    // ── DB Kayıt ─────────────────────────────────────────
    const { data: inserted, error: insertError } = await supabase
      .from('manual_emails')
      .insert({
        sender_name      : settings.sender_name,
        sender_email     : settings.sender_email,
        to_emails        : body.to,
        cc_emails        : body.cc ?? [],
        subject          : body.subject,
        html_content     : body.html_content,
        status           : 'pending',
        brevo_message_ids: [],
        sent_by          : res.locals.operator.id,
      })
      .select()
      .single()

    if (insertError || !inserted) {
      console.error('[composeSend] insert failed')
      res.status(500).json({
        success: false,
        error: 'DB kayıt hatası'
      })
      return
    }

    console.log('[composeSend] DB kaydı oluştu, id:', inserted.id)

    // ── Brevo Gönderim ───────────────────────────────────
    const results: Array<{
      email    : string
      success  : boolean
      messageId?: string
      error?   : string
    }> = []
    const messageIds: string[] = []

    const wrappedHtml = wrapWithEmailLayout(body.html_content, settings)

    for (const recipient of body.to) {
      try {
        // Payload hazırla
        const payload: {
          sender     : { name: string; email: string }
          to         : Array<{ email: string; name: string }>
          subject    : string
          htmlContent: string
          cc?        : Array<{ email: string; name: string }>
        } = {
          sender     : {
            name : settings.sender_name,
            email: settings.sender_email
          },
          to         : [{ email: recipient.email, name: recipient.name }],
          subject    : body.subject,
          htmlContent: wrappedHtml,
        }

        // ✅ CC varsa ekle, yoksa hiç gönderme
        if (body.cc && body.cc.length > 0) {
          payload.cc = body.cc
        }

        const brevoResp = await sendEmail(payload, settings.brevo_api_key)

        messageIds.push(brevoResp.messageId)
        results.push({
          email    : recipient.email,
          success  : true,
          messageId: brevoResp.messageId
        })
        
      } catch {
        const errMsg = 'Gönderilemedi'
        results.push({
          email  : recipient.email,
          success: false,
          error  : errMsg
        })
        console.error('[composeSend] delivery failed')
      }
    }

    const sentCount   = results.filter(r => r.success).length
    const failedCount = results.filter(r => !r.success).length

    // ── DB Güncelle ──────────────────────────────────────
    await supabase
      .from('manual_emails')
      .update({
        status           : sentCount > 0 ? 'sent' : 'failed',
        brevo_message_ids: messageIds,
        error_message    : failedCount > 0 ? `${failedCount} alıcıya gönderilemedi` : null,
        sent_at          : new Date().toISOString(),
      })
      .eq('id', inserted.id)

    console.log(`[composeSend] tamamlandı: ${sentCount} gönderildi, ${failedCount} hata`)

    // ── HER ZAMAN JSON DÖN ───────────────────────────────
    res.status(200).json({
      success     : failedCount === 0,
      sent_count  : sentCount,
      failed_count: failedCount,
      results,
    })

  } catch {
    console.error('[composeSend] unexpected error')
    res.status(500).json({
      success     : false,
      error       : 'Sunucu hatası',
      sent_count  : 0,
      failed_count: 0,
      results     : [],
    })
  }
})

export { router as composeSendRouter }

