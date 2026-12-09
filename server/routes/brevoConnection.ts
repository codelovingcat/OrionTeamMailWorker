import { Router } from 'express'
import type { BrevoStatus } from '../../src/lib/brevoStatus'

export function createProviderRouter(probe: () => Promise<BrevoStatus>) {
  const router = Router()
  router.get('/settings/brevo-connection', async (_req, res) => {
    if (res.locals.operator?.role !== 'admin') {
      res.status(403).json({ success: false, error: 'Yönetici yetkisi gerekir.' })
      return
    }
    res.set('Cache-Control', 'no-store')
    try { res.json({ success: true, code: await probe() }) }
    catch { res.status(503).json({ success: false, error: 'Bağlantı bilgileri okunamadı.' }) }
  })
  return router
}
