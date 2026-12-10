const retiredHosts = new Set([
  'orionteamcommunitymaildashboard.onrender.com',
  'orionteammailworker.onrender.com',
])
export const DEFAULT_DASHBOARD_ORIGIN='https://orion-community-mail-bcze.onrender.com/'
export function dashboardOrigin(value:string|undefined):string {
  if(!value)return DEFAULT_DASHBOARD_ORIGIN
  try{
    const url=new URL(value)
    if(url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&value===url.origin+'/'&&!retiredHosts.has(url.hostname))return value
  }catch{/* preserve verified origin */}
  return DEFAULT_DASHBOARD_ORIGIN
}
export function dashboardRedirect(hostname: string, configuredOrigin?:string): string | null {
  const root=dashboardOrigin(configuredOrigin)
  return retiredHosts.has(hostname)&&hostname!==new URL(root).hostname?root:null
}
