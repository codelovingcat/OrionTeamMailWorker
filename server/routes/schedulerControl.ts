import { Router } from 'express'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { AUTO_DELIVERY_KEY, readAutomaticDelivery } from '../lib/automaticDelivery'

type MonitorStatus = {mode:string;interval_seconds:number;running:boolean;last_completed_at:string|null;last_success_at:string|null;last_outcome:string|null;healthy:boolean}
const changeSchema = z.object({enabled:z.boolean(),expectedPending:z.number().int().nonnegative().optional(),confirmBacklog:z.boolean().optional()}).strict()

export function createSchedulerControlRouter(db:SupabaseClient, monitor:()=>MonitorStatus, ready:()=>Promise<boolean>) {
  const router = Router()
  async function snapshot(role:string) {
    const [enabled,master,pending,old,claimed] = await Promise.all([
      readAutomaticDelivery(db),
      db.from('email_settings').select('setting_value').eq('setting_key','enabled').maybeSingle(),
      db.from('email_queue').select('id',{count:'exact',head:true}).eq('status','pending').is('dashboard_hidden_at',null).is('delivery_claim_token',null),
      db.from('email_queue').select('id',{count:'exact',head:true}).eq('status','pending').is('dashboard_hidden_at',null).is('delivery_claim_token',null).lt('created_at',new Date(Date.now()-24*60*60_000).toISOString()),
      db.from('email_queue').select('id',{count:'exact',head:true}).eq('status','pending').not('delivery_claim_token','is',null),
    ])
    if (master.error || !['true','false'].includes(master.data?.setting_value) || [pending,old,claimed].some(r=>r.error||r.count===null)) throw Error('Scheduler status unavailable')
    const status=monitor()
    return {...status,enabled,mail_enabled:master.data?.setting_value==='true',pending:pending.count!,old_pending:old.count!,claimed:claimed.count!,can_edit:role==='admin'}
  }
  router.get('/scheduler/status',async(_req,res)=>{
    try {res.json({success:true,...await snapshot(res.locals.operator.role)})}
    catch {res.status(503).json({success:false,error:'Otomatik gönderim durumu alınamadı.'})}
  })
  router.patch('/scheduler/status',async(req,res)=>{
    if(res.locals.operator?.role!=='admin'){res.status(403).json({success:false,error:'Yönetici yetkisi gerekir.'});return}
    const change=changeSchema.safeParse(req.body)
    if(!change.success){res.status(400).json({success:false,error:'Geçersiz istek.'});return}
    try {
      if(change.data.enabled){
        const current=await snapshot('admin')
        if(current.mode==='disabled'||!current.mail_enabled||!await ready()){
          res.status(409).json({success:false,error:'Gönderim altyapısı hazır değil.'});return
        }
        if(change.data.confirmBacklog!==true||change.data.expectedPending!==current.pending){
          res.status(409).json({success:false,error:'Kuyruk değişti. Güncel kayıtları kontrol edip tekrar onaylayın.'});return
        }
      }
      // Disabling is deliberately independent of readiness/backlog checks.
      const {error}=await db.from('email_settings').upsert({setting_key:AUTO_DELIVERY_KEY,setting_value:String(change.data.enabled),updated_at:new Date().toISOString()},{onConflict:'setting_key'})
      if(error)throw Error('Scheduler setting write failed')
      res.json({success:true,enabled:change.data.enabled})
    } catch {res.status(503).json({success:false,error:'Otomatik gönderim ayarı kaydedilemedi.'})}
  })
  return router
}
