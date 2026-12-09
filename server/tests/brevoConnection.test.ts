import { test } from 'node:test'
import assert from 'node:assert/strict'
import { connectionStatus, createBrevoProbe } from '../lib/brevoConnection'
import { blocksDelivery } from '../../src/lib/brevoStatus'

test('normalizes provider responses without publishing raw keys, addresses, or account fields', () => {
  assert.equal(connectionStatus(401,{message:'Key not found'}),'invalid_key')
  assert.equal(connectionStatus(401,{message:'We have detected you are using an unrecognised IP address 192.0.2.1'}),'ip_blocked')
  assert.equal(connectionStatus(403,{message:'IP address is not authorized'}),'ip_blocked')
  assert.equal(connectionStatus(401,{message:'private provider diagnostic'}),'auth_rejected')
  assert.equal(connectionStatus(403,{message:'Access denied'}),'access_denied')
  assert.equal(connectionStatus(200,{email:'private@example.invalid'}),'connected')
  for (const status of [301,429,500]) assert.equal(connectionStatus(status,{}),'unavailable')
  assert.equal(blocksDelivery('access_denied'),false)
  assert.equal(blocksDelivery('invalid_key'),true)
})
test('fixed account probe coalesces calls, rechecks changed credentials and expires after 30 seconds', async () => {
  let calls=0, t=10
  const probe=createBrevoProbe(async()=>{ calls++; return 'connected' },()=>t)
  assert.equal(await probe('   '),'missing_key')
  await Promise.all([probe('mock-a'),probe('mock-a')]); assert.equal(calls,1)
  await probe('mock-b'); assert.equal(calls,2)
  t+=30000; await probe('mock-b'); assert.equal(calls,3)
})

import express from 'express'
import { once } from 'node:events'
import { createProviderRouter } from '../routes/brevoConnection'
import { requireMailOperator } from '../lib/mailAuthorization'
test('the diagnostic is read-only, admin-only and exposes only its normalized status', async () => {
  let calls=0
  const app=express()
  app.use(requireMailOperator(async token=>({id:token,app_metadata:{mail_role:token}})))
  app.use(createProviderRouter(async()=>{calls++;return 'ip_blocked'}))
  const server=app.listen(0,'127.0.0.1');await once(server,'listening')
  try {
    const a=server.address();assert.ok(a&&typeof a!=='string')
    const url='http://127.0.0.1:'+a.port+'/settings/brevo-connection'
    assert.equal((await fetch(url)).status,401)
    assert.equal((await fetch(url,{headers:{Authorization:'Bearer operator'}})).status,403)
    const headers={Authorization:'Bearer admin'}
    assert.equal((await fetch(url,{method:'POST',headers})).status,404);assert.equal(calls,0)
    const r=await fetch(url,{headers});assert.equal(r.headers.get('cache-control'),'no-store')
    assert.deepEqual(await r.json(),{success:true,code:'ip_blocked'});assert.equal(calls,1)
  } finally {server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()))}
})
