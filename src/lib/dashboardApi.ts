import { apiFetch } from './apiFetch'
import type { EmailTemplate } from './types'
export async function readApi<T>(path:string, init?:RequestInit):Promise<T>{
  const res=await apiFetch(path,init)
  if(!res.ok) throw new Error(res.status===401?'Oturum açmanız gerekiyor':res.status===403?'Yetkiniz yok':res.status===400?'Geçersiz istek':'Sunucu işlemi başarısız')
  return res.json() as Promise<T>
}
export async function getSettings(){
  return (await readApi<{data:Array<{setting_key:string;setting_value:string|null}>}>('/api/dashboard/settings')).data
}
export async function getTemplates(){
  return (await readApi<{data:EmailTemplate[]}>('/api/templates')).data
}
export async function saveSetting(key:string,value:string){
  await readApi('/api/dashboard/settings/'+encodeURIComponent(key),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value})})
}
