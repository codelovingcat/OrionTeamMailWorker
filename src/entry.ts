// Only the Express origin serves the authenticated API. Retired static URLs
// must not carry an old query string, login fragment or session to that origin.
const staticDashboards = new Set([
  'orionteamcommunitymaildashboard.onrender.com',
  'orionteammailworker.onrender.com',
])
if (staticDashboards.has(window.location.hostname)) {
  window.location.replace('https://orionmailworker.onrender.com/')
} else {
  void import('./main')
}
