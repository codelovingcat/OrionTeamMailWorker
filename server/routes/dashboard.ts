import { Router } from 'express'
import type { SupabaseClient } from '@supabase/supabase-js'

export const visibleSettings = ['sender_email','sender_name','sender_logo_url','sender_website','sender_address','daily_limit','retry_limit','enabled'] as const
export function validSetting(key: string, value: unknown): value is string {
  if (!(visibleSettings as readonly string[]).includes(key) || typeof value !== 'string' || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)) return false
  if (key === 'daily_limit' || key === 'retry_limit') return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= (key === 'daily_limit' ? 100000 : 20)
  if (key === 'enabled') return value === 'true' || value === 'false'
  if (key === 'sender_email') return value.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  if (key === 'sender_name') return value.trim().length > 0 && value.length <= 255
  if (key === 'sender_website' || key === 'sender_logo_url') {
    if (!value) return true
    try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password } catch { return false }
  }
  return true
}
export function safeSettings(rows: Array<{ setting_key: string; setting_value: string | null }>) {
  return rows.filter(row => (visibleSettings as readonly string[]).includes(row.setting_key))
    .map(row => ({ setting_key: row.setting_key, setting_value: row.setting_value }))
}
export function validPage(value: unknown) {
  if (value === undefined) return 1
  return typeof value === 'string' && /^\d{1,5}$/.test(value) && Number(value) >= 1 ? Number(value) : null
}

export function dashboardRouter(db: SupabaseClient) {
  const router = Router()
  router.use((_req,res,next) => { res.set('Cache-Control','no-store'); next() })
  router.get('/dashboard/settings', async (_req,res) => {
    const {data,error} = await db.from('email_settings').select('setting_key,setting_value').in('setting_key',[...visibleSettings])
    if(error || !data) return res.status(503).json({error:'Ayarlar alınamadı'})
    return res.json({data:safeSettings(data)})
  })
  router.put('/dashboard/settings/:key', async (req,res) => {
    if(res.locals.operator?.role !== 'admin') return res.status(403).json({error:'Yönetici yetkisi gerekli'})
    const key=String(req.params.key), value=req.body?.value
    if(!validSetting(key,value)) return res.status(400).json({error:'Geçersiz ayar'})
    const {error}=await db.from('email_settings').upsert({setting_key:key,setting_value:value,updated_at:new Date().toISOString()},{onConflict:'setting_key'})
    if(error) return res.status(503).json({error:'Ayar kaydedilemedi'})
    return res.json({success:true})
  })
  router.get('/dashboard/stats', async (_req,res) => {
    const today=new Date(); today.setUTCHours(0,0,0,0)
    const count=(status:string)=>db.from('email_queue').select('id',{count:'exact',head:true}).eq('status',status)
    const [pending,sent,failed,daily,last,limit]=await Promise.all([
      count('pending'),count('sent'),count('failed'),count('sent').gte('sent_at',today.toISOString()),
      db.from('email_queue').select('sent_at').eq('status','sent').not('sent_at','is',null).order('sent_at',{ascending:false}).limit(1).maybeSingle(),
      db.from('email_settings').select('setting_value').eq('setting_key','daily_limit').maybeSingle()
    ])
    const dailyLimit=Number(limit.data?.setting_value)
    if([pending,sent,failed,daily,last,limit].some(x=>x.error) || [pending,sent,failed,daily].some(x=>x.count===null) || !Number.isSafeInteger(dailyLimit) || dailyLimit<1)
      return res.status(503).json({error:'Metrikler alınamadı'})
    return res.json({data:{total_pending:pending.count,total_sent:sent.count,total_failed:failed.count,sent_today:daily.count,daily_limit:dailyLimit,last_run_at:last.data?.sent_at??null}})
  })
  router.get('/dashboard/queue', async (req,res) => {
    const page=validPage(req.query.page), status=req.query.status??'all'
    if(page===null || typeof status!=='string' || !['all','pending','sent','failed'].includes(status)) return res.status(400).json({error:'Geçersiz filtre'})
    let q=db.from('email_queue').select('id,recipient_email,recipient_name,template_code,priority,status,attempt_count,created_at,error_message',{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false}).range((page-1)*20,page*20-1)
    if(status!=='all') q=q.eq('status',status)
    const {data,count,error}=await q
    if(error || count===null || !data) return res.status(503).json({error:'Kuyruk alınamadı'})
    return res.json({data:data.map(row=>({...row,error_message:row.error_message?'Gönderim hatası; sunucu kayıtlarını inceleyin.':null})),total:count})
  })
  router.get('/dashboard/logs',async (_req,res)=>{
    const {data,error}=await db.from('email_send_logs').select('id,queue_id,recipient_email,template_code,event_type,created_at').order('created_at',{ascending:false}).limit(50)
    if(error || !data) return res.status(503).json({error:'Loglar alınamadı'})
    return res.json({data:data.map(row=>({...row,event_data:{}}))})
  })
  router.get('/dashboard/recipients',async (req,res)=>{
    const term=typeof req.query.q==='string'?req.query.q.trim():''
    if(term.length<2 || term.length>100 || /[^\p{L}\p{N} .@+_-]/u.test(term)) return res.status(400).json({error:'Geçersiz arama'})
    // Separate ilike filters avoid interpolating user input into PostgREST OR syntax.
    const pattern='%'+term.replace(/[_%]/g,'\\$&')+'%'
    const members=()=>db.from('members').select('id,name,email,avatar,job_title').eq('is_active',true).not('email','is',null)
    const speakers=()=>db.from('speakers').select('id,full_name,email,image_url,title,company').not('email','is',null)
    const [mn,me,sn,se]=await Promise.all([members().ilike('name',pattern).limit(5),members().ilike('email',pattern).limit(5),speakers().ilike('full_name',pattern).limit(5),speakers().ilike('email',pattern).limit(5)])
    if([mn,me,sn,se].some(x=>x.error)) return res.status(503).json({error:'Alıcılar alınamadı'})
    const unique=<T extends {id:string}>(rows:T[])=>[...new Map(rows.map(row=>[row.id,row])).values()].slice(0,5)
    return res.json({data:[...unique([...(mn.data??[]),...(me.data??[])]).filter(m=>m.email?.trim()).map(m=>({id:m.id,name:m.name,email:m.email,type:'member',subtitle:m.job_title??'',avatar:m.avatar??null})),...unique([...(sn.data??[]),...(se.data??[])]).filter(s=>s.email?.trim()).map(s=>({id:s.id,name:s.full_name,email:s.email,type:'speaker',subtitle:[s.title,s.company].filter(Boolean).join(' · '),avatar:s.image_url??null}))]})
  })
  return router
}
