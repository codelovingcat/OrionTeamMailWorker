const retiredHosts = new Set([
  'orionteamcommunitymaildashboard.onrender.com',
  'orionteammailworker.onrender.com',
])
export function dashboardRedirect(hostname: string): string | null {
  return retiredHosts.has(hostname) ? 'https://orion-community-mail-bcze.onrender.com/' : null
}
