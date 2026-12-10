import test from 'node:test'
import assert from 'node:assert/strict'
import { dashboardRedirect, dashboardOrigin } from '../../src/lib/dashboardRedirect'
test('only retired hosts redirect to the secured root without preserving URL state', () => {
  const root = 'https://orion-community-mail-bcze.onrender.com/'
  for (const host of ['orionteammailworker.onrender.com', 'orionteamcommunitymaildashboard.onrender.com']) {
    assert.equal(dashboardRedirect(new URL('https://'+host+'/old?task=1#old-session').hostname), root)
  }
  for (const host of [new URL(root).hostname, 'localhost', 'example.org', 'orionteammailworker.onrender.com.example.org']) {
    assert.equal(dashboardRedirect(host), null)
  }
})

test('new origin is configurable without forwarding auth URL state or redirecting into a retired host',()=>{
 const root='https://new-mail.example.invalid/'
 assert.equal(dashboardRedirect('orionteammailworker.onrender.com',root),root)
 assert.equal(dashboardRedirect('new-mail.example.invalid',root),null)
 for(const invalid of ['http://test.invalid/','https://user:secret@test.invalid/','https://test.invalid/path','https://test.invalid/?token=x','https://orionteammailworker.onrender.com/'])assert.equal(dashboardOrigin(invalid),dashboardOrigin(undefined))
})
