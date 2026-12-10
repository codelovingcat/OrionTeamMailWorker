import { useState, useEffect } from 'react'
import { dashboardApi } from '../lib/dashboardApi'

type Entry = {id:number;status:string}
type Result = {affected:number;cancelled:number;skipped:number}
export function useMailCleanup(kind:'queue'|'history'|'logs', rows:Entry[], scope:string, onComplete:()=>void, _status='all', loading=false) {
  const [admin,setAdmin] = useState(false)
  const [selected,setSelected] = useState<number[]>([])
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  useEffect(()=>{
    let active=true
    void dashboardApi<{role:string}>('/api/session').then(r=>{if(active)setAdmin(r.role==='admin')}).catch(()=>{if(active)setAdmin(false)})
    return ()=>{active=false}
  },[])
  useEffect(()=>{setSelected([])},[scope])
  const ids = (loading?[]:rows).map(r=>r.id)
  const picked = selected.filter(id=>ids.includes(id))
  const all = ids.length>0 && ids.every(id=>picked.includes(id))
  function toggle(id:number) {setSelected(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id])}
  async function clear(mode:'selected'|'all', singleId?:number) {
    if (!admin || busy || loading) return
    setBusy(true);setNotice('')
    try {
      const preview = mode==='all'
        ? await dashboardApi<{ids:number[];pending:number}>(`/api/mail-cleanup/${kind}?status=all`)
        : {ids:singleId===undefined?picked:[singleId],pending:rows.filter(r=>(singleId===undefined?picked.includes(r.id):r.id===singleId)&&r.status==='pending').length}
      if (!preview.ids.length) {setNotice('Temizlenebilecek kayıt yok.');return}
      const scopeLabel = mode==='all'?(kind==='logs'?'Tüm loglar':'Tüm mailler (aktif filtre ve seçimden bağımsız uygun kayıtlar)'):'Seçilen kayıtlar'
      if (!window.confirm(`${scopeLabel}: ${preview.ids.length} kayıt.\n${kind==='logs'?'Loglar yalnızca görünümden kaldırılır; denetim geçmişi korunur.':preview.pending+' bekleyen mail iptal edilebilir. Gönderim geçmişi ve tekrar gönderim koruması saklanır.'} Devam edilsin mi?`)) return
      const result=await dashboardApi<Result>(`/api/mail-cleanup/${kind}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:preview.ids})})
      setSelected([]);setNotice(`${result.affected} kayıt kaldırıldı, ${kind==='logs'?'':result.cancelled+' bekleyen mail iptal edildi, '}${result.skipped} kayıt atlandı.`);onComplete()
    } catch(err){setNotice(err instanceof Error?err.message:'Temizleme başarısız.')}
    finally{setBusy(false)}
  }
  const header=admin?<input type="checkbox" aria-label="Bu sayfadaki uygun kayıtların tümünü seç" checked={all} disabled={busy||loading||!ids.length} onChange={()=>setSelected(all?[]:ids)} className="accent-indigo-500"/>:null
  function checkbox(id:number) {return admin?<input type="checkbox" aria-label={`Kayıt ${id} seç`} checked={picked.includes(id)} disabled={busy||loading||!ids.includes(id)} onChange={()=>toggle(id)} className="accent-indigo-500"/>:null}
  const toolbar=admin?<div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-gray-700 text-xs">
    <span>{picked.length} seçildi</span>
    <button type="button" disabled={busy||loading||!picked.length} onClick={()=>void clear('selected')} className="rounded bg-red-700 px-3 py-1.5 text-white disabled:opacity-40">Seçilenleri sil</button>
    <button type="button" disabled={busy||loading} onClick={()=>void clear('all')} className="rounded border border-red-700 px-3 py-1.5 text-red-300 disabled:opacity-40">{kind==='logs'?'Tüm logları sil':'Tüm mailleri sil'}</button>
    {notice && <span role="status" className="text-gray-200">{notice}</span>}
  </div>:null
  return {admin,busy,header,checkbox,toolbar,clear}
}
