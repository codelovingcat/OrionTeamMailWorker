// Only task selectors at the verified portal origin may be opened from the
// privileged dashboard. The caller supplies the deployment's trusted origin.
export const CURRENT_PORTAL_ORIGIN = 'https://orion-community-member-portal.vercel.app/'
export function safeTaskPreviewLink(value:unknown, trustedOrigin:string= CURRENT_PORTAL_ORIGIN):string|null {
  if(typeof value!=='string')return null
  try{
    const url=new URL(value), allowed=new URL(trustedOrigin)
    if(allowed.protocol!=='https:'||allowed.username||allowed.password||allowed.port||trustedOrigin!==allowed.origin+'/')return null
    const id=url.searchParams.get('task')
    if(!id||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return null
    return value===allowed.origin+'/?task='+id?value:null
  }catch{return null}
}
