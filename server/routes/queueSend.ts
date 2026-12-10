import { Router } from 'express'
import { supabase } from '../lib/supabase'
import { processEmailQueue } from '../lib/queueWorker'

const router = Router()

router.post('/queue/:id/send', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id <= 0) {
    res.status(400).json({ success: false, error: 'Geçersiz ID' })
    return
  }
  const result = await processEmailQueue(id)
  res.status(result.success ? 200 : 409).json({ ...result, error: result.success ? undefined : result.message })
})

router.delete('/queue/:id', async (req, res) => {
  if (res.locals.operator?.role !== 'admin') { res.status(403).json({success:false,error:'Yönetici yetkisi gerekir'}); return }
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({success:false,error:'Geçersiz ID'}); return }
  const {data,error} = await supabase.rpc('clear_mail_dashboard',{p_kind:'queue',p_ids:[id]})
  if (error) { res.status(503).json({success:false,error:'Kuyruk kaydı kaldırılamadı'}); return }
  if (!data?.affected) { res.status(409).json({success:false,error:'Kayıt bulunamadı veya işlemde'}); return }
  res.json({success:true,...data})
})

export { router as queueSendRouter }
