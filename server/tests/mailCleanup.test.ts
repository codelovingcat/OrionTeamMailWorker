import { test } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { once } from 'node:events'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createMailCleanupRouter } from '../routes/mailCleanup'
import { requireMailOperator } from '../lib/mailAuthorization'

test('cleanup requires admin, validates snapshot IDs, and preserves partial results', async () => {
  const calls: unknown[] = []
  const db = {rpc:async (name:string,args:unknown)=>{calls.push([name,args]);return {data:{affected:1,cancelled:1,skipped:1},error:null}}} as unknown as SupabaseClient
  const app = express()
  app.use('/api',requireMailOperator(async token=>({id:token,app_metadata:{mail_role:token}})),express.json(),createMailCleanupRouter(db))
  const server=app.listen(0,'127.0.0.1');await once(server,'listening')
  try {
    const address=server.address();assert.ok(address&&typeof address!=='string')
    const root='http://127.0.0.1:'+address.port+'/api/mail-cleanup/'
    const post=(role:string,kind:string,ids:unknown)=>fetch(root+kind,{method:'POST',headers:{Authorization:'Bearer '+role,'Content-Type':'application/json'},body:JSON.stringify({ids})})
    assert.equal((await post('operator','queue',[1])).status,403)
    assert.equal((await post('admin','invalid',[1])).status,400)
    assert.equal((await post('admin','queue',[])).status,400)
    assert.equal((await post('admin','queue',[0])).status,400)
    assert.equal(calls.length,0)
    const response=await post('admin','queue',[1,2,2])
    assert.equal(response.status,200)
    assert.deepEqual(await response.json(),{success:true,affected:1,cancelled:1,skipped:1})
    assert.deepEqual(calls,[['clear_mail_dashboard',{p_kind:'queue',p_ids:[1,2]}]])
    assert.equal((await post('operator','logs',[1])).status,403)
    assert.equal((await post('admin','logs',[])).status,400)
    assert.equal((await post('admin','logs',[3,3])).status,200)
    assert.deepEqual(calls.at(-1),['clear_mail_log_dashboard',{p_ids:[3]}])
    const preview=await fetch(root+'queue?status=review',{headers:{Authorization:'Bearer admin'}})
    assert.deepEqual(await preview.json(),{success:true,ids:[],pending:0})
    assert.equal((await fetch(root+'history?status=pending',{headers:{Authorization:'Bearer admin'}})).status,400)
  }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()))}
})
