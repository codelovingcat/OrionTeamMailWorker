import { Router } from 'express'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const kindSchema = z.enum(['queue','history'])
const filterSchema = z.enum(['all','pending','sent','failed','review']).default('all')
const idsSchema = z.array(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)).min(1).max(5000)
export function createMailCleanupRouter(db: SupabaseClient) {
  const router = Router()
  router.use('/mail-cleanup', (_req,res,next) => {
    if (res.locals.operator?.role !== 'admin') {
      res.status(403).json({success:false,error:'Bu işlem için yönetici yetkisi gerekir.'}); return
    }
    next()
  })
  router.get('/mail-cleanup/:kind', async (req,res) => {
    const kind = kindSchema.safeParse(req.params.kind), filter = filterSchema.safeParse(req.query.status)
    if (!kind.success || !filter.success || (kind.data === 'history' && filter.data !== 'all')) {
      res.status(400).json({success:false,error:'Geçersiz filtre'}); return
    }
    try {
      const rows: {id:number;status:string}[] = []
      if (filter.data !== 'review') {
        let cursor = 0
        for (;;) {
          let q = db.from(kind.data === 'queue' ? 'email_queue' : 'manual_emails').select('id,status')
            .is('dashboard_hidden_at',null).gt('id',cursor)
          if (kind.data === 'queue') {
            q = q.is('delivery_claim_token',null)
            if (filter.data !== 'all') q = q.eq('status',filter.data)
          } else q = q.in('status',['sent','failed'])
          const {data,error} = await q.order('id',{ascending:true}).limit(500)
          if (error) throw Error('Cleanup preview failed')
          const page = data ?? []
          rows.push(...page)
          if (rows.length > 5000) { res.status(400).json({success:false,error:'Tek işlemde en fazla 5000 kayıt. Filtreyi daraltın.'}); return }
          if (page.length < 500) break
          cursor = page[page.length-1].id
        }
      }
      res.json({success:true,ids:rows.map(row=>row.id),pending:rows.filter(row=>row.status==='pending').length})
    } catch { res.status(503).json({success:false,error:'Temizleme önizlemesi alınamadı'}) }
  })
  router.post('/mail-cleanup/:kind',async (req,res) => {
    const kind = kindSchema.safeParse(req.params.kind), ids = idsSchema.safeParse(req.body?.ids)
    if (!kind.success || !ids.success) { res.status(400).json({success:false,error:'Geçersiz kayıt seçimi'}); return }
    try {
      const {data,error} = await db.rpc('clear_mail_dashboard',{p_kind:kind.data,p_ids:[...new Set(ids.data)]})
      if (error) throw Error('Cleanup failed')
      res.json({success:true,...data})
    } catch { res.status(503).json({success:false,error:'Temizleme tamamlanamadı'}) }
  })
  return router
}
