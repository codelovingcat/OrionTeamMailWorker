import { manualPayloadSchema } from '../lib/manualPayload'
import { Router } from 'express'
import type { Request, Response } from 'express'
import { supabase } from '../lib/supabase'
import { renderQueueTemplate, TemplateContractError } from '../lib/templateContract'
import type { EmailTemplate } from '../../src/lib/types'
import { loadEmailSettings } from '../lib/settingsLoader'

const router = Router()

const MANUAL_TEMPLATE_CODE = 'manual_compose'

/**
 * Manuel Compose Form datasını email_queue'ya ekler.
 * Worker kuyruktan okuyup email_templates[template_code] ile render eder.
 *
 * POST /queue/enqueue-manual
 */
router.post('/queue/enqueue-manual', async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = manualPayloadSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Geçersiz mail içeriği veya alıcı sınırı' })
      return
    }
    const body = parsed.data

    // Settings
    const settings = await loadEmailSettings(supabase)
    if (!settings.enabled) {
      res.status(503).json({ success: false, error: 'Mail sistemi devre dışı' })
      return
    }

    const { data: template, error: templateError } = await supabase.from('email_templates').select('id,template_name,template_code,subject,html_content,is_active,brevo_template_id,created_at').eq('template_code',MANUAL_TEMPLATE_CODE).eq('is_active',true).maybeSingle()
    if (templateError) { res.status(503).json({success:false,error:'Şablon alınamadı'}); return }
    if (!template) { res.status(422).json({success:false,error:'Aktif manuel mail şablonu bulunamadı'}); return }
    try { renderQueueTemplate(template as EmailTemplate,{subject:body.subject,html_content:body.html_content}) }
    catch (err) { if(err instanceof TemplateContractError){res.status(422).json({success:false,error:'Manuel mail şablonu geçersiz'});return} throw err }
    const priority: 'low' | 'medium' | 'high' = 'medium'

    // Her To alıcı için ayrı queue item ekleyelim (queue worker tek recipient gönderiyor)
    // email_queue table'ında template_code foreign key constraint'i var.
    // Bu yüzden manuel template_code için zorunlu olarak email_templates tablosunda aktif bir kayıt olmalı.
    // Hataları HTTP 500 yerine kullanıcıya anlaşılır dönelim.
    const insertRows = body.to.map((r) => ({
      recipient_email: r.email,
      recipient_name: r.name ?? null,
      template_code: MANUAL_TEMPLATE_CODE,
      template_params: {
        subject: body.subject!.trim(),
        html_content: body.html_content!,
      } as Record<string, string>,

      cc_emails: body.cc,
      priority,
      status: 'pending',
      attempt_count: 0,
      last_attempt_at: null,
      sent_at: null,
      error_message: null,
      brevo_message_id: null,
    }))


    const { data: inserted, error: insertErr } = await supabase
      .from('email_queue')
      .insert(insertRows)
      .select('id')

    if (insertErr) {
      res.status(500).json({ success: false, error: 'DB kayıt hatası' })
      return
    }

    res.status(200).json({
      success: true,
      message: 'Mail kuyruga eklendi',
      queue_ids: (inserted ?? []).map((r: any) => r.id),
    })
  } catch {
    res.status(500).json({
      success: false,
      error: 'Sunucu hatası',
    })
  }
})

export { router as queueEnqueueManualRouter }

