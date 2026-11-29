import {useEffect,useState} from 'react'
import {getSettings,saveSetting} from '../lib/dashboardApi'
const fields = [['sender_email','Gönderici E-posta'],['sender_name','Gönderici Adı'],['sender_logo_url','Logo URL'],['sender_website','Website URL'],['sender_address','Adres'],['daily_limit','Günlük Mail Limiti'],['retry_limit','Maksimum Deneme Sayısı'],['enabled','Mail Gönderimi']] as const
export default function SettingsPanel(){
 const [settings,setSettings]=useState<Record<string,string>>({})
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState<string|null>(null)
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 async function load(){
  setLoading(true);setError('')
  try{setSettings(Object.fromEntries((await getSettings()).map(r=>[r.setting_key,r.setting_value??''])))}
  catch(e){setError(e instanceof Error?e.message:'Ayarlar alınamadı')}
  finally{setLoading(false)}
 }
 useEffect(()=>{void load()},[])
 async function save(key:string){
  setSaving(key);setError('');setNotice('')
  try{await saveSetting(key,settings[key]??'');setNotice('Ayar kaydedildi')}
  catch(e){setError(e instanceof Error?e.message:'Ayar kaydedilemedi')}
  finally{setSaving(null)}
 }
 return <section className="bg-gray-800 border border-gray-700 rounded-2xl p-6 space-y-4">
  <h2 className="font-semibold">Sistem Ayarları</h2>
  <p className="text-sm text-gray-400">Brevo anahtarı yalnızca sunucu tarafında yönetilir. Ayar değişiklikleri yönetici yetkisi gerektirir.</p>
  {error&&<p role="alert" className="text-red-400">{error}</p>}
  {notice&&<p role="status" className="text-green-400">{notice}</p>}
  <button type="button" disabled={loading||saving!==null} onClick={()=>void load()} className="underline">Yenile</button>
  {loading?<p>Yükleniyor…</p>:fields.map(([key,label])=><div key={key} className="space-y-1"><label htmlFor={key} className="text-sm">{label}</label><div className="flex gap-2">
  {key==='enabled'?<select id={key} value={settings[key]??''} onChange={e=>setSettings(s=>({...s,[key]:e.target.value}))} className="flex-1 bg-gray-900 rounded p-2"><option value="" disabled>Seçin</option><option value="true">Etkin</option><option value="false">Devre dışı</option></select>:<input id={key} value={settings[key]??''} onChange={e=>setSettings(s=>({...s,[key]:e.target.value}))} className="flex-1 bg-gray-900 rounded p-2" />}
  <button type="button" disabled={saving!==null} onClick={()=>void save(key)} className="bg-indigo-600 rounded px-3 disabled:opacity-50">{saving===key?'Kaydediliyor…':'Kaydet'}</button></div></div>)}
 </section>
}
