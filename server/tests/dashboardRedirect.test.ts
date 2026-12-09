import test from 'node:test'
import assert from 'node:assert/strict'
import { dashboardRedirect } from '../../src/lib/dashboardRedirect'
test('only retired hosts redirect to the secured root without preserving URL state', () => {
  const root = 'https://orion-community-mail-bcze.onrender.com/'
  for (const host of ['orionteammailworker.onrender.com', 'orionteamcommunitymaildashboard.onrender.com']) {
    assert.equal(dashboardRedirect(new URL('https://'+host+'/old?task=1#old-session').hostname), root)
  }
  for (const host of [new URL(root).hostname, 'localhost', 'example.org', 'orionteammailworker.onrender.com.example.org']) {
    assert.equal(dashboardRedirect(host), null)
  }
})
