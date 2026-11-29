import {test} from 'node:test'
import assert from 'node:assert/strict'
import { safeSettings, validSetting, validPage, dashboardRouter } from '../routes/dashboard'
import { requireMailOperator } from '../lib/mailAuthorization'
import express from 'express'
import { once } from 'node:events'
import type { SupabaseClient } from '@supabase/supabase-js'
test('only explicitly allowed settings are exposed and writable',()=>{
 assert.deepEqual(safeSettings([{setting_key:'brevo_api_key',setting_value:'secret'},{setting_key:'other_secret',setting_value:'hidden'},{setting_key:'sender_name',setting_value:'Orion'}]),[{setting_key:'sender_name',setting_value:'Orion'}])
 assert.equal(validSetting('brevo_api_key','new'),false)
 assert.equal(validSetting('daily_limit','NaN'),false)
 assert.equal(validSetting('retry_limit','21'),false)
 assert.equal(validSetting('sender_website','javascript:alert(1)'),false)
 assert.equal(validSetting('sender_website','https://name:pass@example.invalid'),false)
 assert.equal(validSetting('enabled','true'),true)
 assert.equal(validPage('0'),null)
 assert.equal(validPage(['1']),null)
 assert.equal(validPage('2'),2)
})
test('dashboard endpoints require operator; settings writes require admin; no credential returned',async()=>{
 let writes=0
 const db={from:()=>({select:()=>({in:async()=>({data:[{setting_key:'brevo_api_key',setting_value:'secret'},{setting_key:'sender_name',setting_value:'Orion'}],error:null})}),upsert:async()=>{writes++;return {error:null}}})} as unknown as SupabaseClient
 const app=express(); app.use('/api',requireMailOperator(async token=>({id:token,app_metadata:{mail_role:token}})),express.json(),dashboardRouter(db))
 const server=app.listen(0,'127.0.0.1');await once(server,'listening')
 try{
  const addr=server.address();assert.ok(addr&&typeof addr!=='string')
  const call=(path:string,token?:string,value?:string)=>fetch('http://127.0.0.1:'+addr.port+'/api/dashboard/'+path,{method:value===undefined?'GET':'PUT',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},...(value===undefined?{}:{body:JSON.stringify({value})})})
  assert.equal((await call('settings')).status,401)
  assert.equal((await call('settings','member')).status,403)
  const response=await call('settings','operator');assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.ok(!(await response.text()).includes('secret'))
  assert.equal((await call('settings/enabled','operator','true')).status,403)
  assert.equal((await call('settings/brevo_api_key','admin','secret')).status,400)
  assert.equal((await call('settings/enabled','admin','false')).status,200)
  assert.equal(writes,1)
 }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()))}
})

import {readdir,readFile} from 'node:fs/promises'
import {join} from 'node:path'
test('browser source contains no direct Supabase table calls',async()=>{
 async function walk(dir:string):Promise<string[]>{const entries=await readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walk(join(dir,e.name)):Promise.resolve([join(dir,e.name)])))).flat()}
 for(const file of (await walk('src')).filter(f=>/\.tsx?$/.test(f))){const source=await readFile(file,'utf8');assert.doesNotMatch(source,/supabase\s*\.\s*from\s*\(/,file)}
})
