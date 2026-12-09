import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isPortalTemplate,producerContract,renderQueueTemplate,TemplateContractError} from '../lib/templateContract'
import type {EmailTemplate} from '../../src/lib/types'
function template(code:string,keys:readonly string[]):EmailTemplate{
 return {id:1,template_name:code,template_code:code,subject:'Fixture '+keys.map(k=>'{{ '+k+' }}').join(' '),html_content:'<p>'+keys.map(k=>'{{'+k+'}}').join(' ')+'</p>',is_active:true,brevo_template_id:null,created_at:''}
}
for(const [code,keys] of Object.entries(producerContract)){
 test(code+' accepts producer parameters and rejects each missing/empty parameter',()=>{
  const t=template(code,keys), params=Object.fromEntries(keys.map(k=>[k,k==='html_content'?'<b>Manual content</b>':'fixture_'+k]))
  if (isPortalTemplate(code)) {
    const selector = code === 'portal_ticket_confirmed' ? 'ticket' : 'task'
    params[selector + '_id'] = '10000000-0000-4000-8000-000000000001'
    params.portal_url = 'https://portal.example.invalid/?' + selector + '=' + params[selector + '_id']
  }
  const rendered=renderQueueTemplate(t,params)
  for(const key of keys){
   assert.ok(rendered.html.includes(params[key]))
   for(const bad of [undefined,null,' ','',{},[]]) assert.throws(()=>renderQueueTemplate(t,{...params,[key]:bad}),TemplateContractError)
  }
  assert.doesNotMatch(rendered.subject,/\{\{/)
  assert.throws(()=>renderQueueTemplate({...t,is_active:false},params),TemplateContractError)
 })
}
test('custom templates validate actual placeholders; inherited values and CRLF subjects are rejected',()=>{
 const t=template('custom',['name'])
 assert.throws(()=>renderQueueTemplate(t,Object.create({name:'inherited'})),TemplateContractError)
 assert.throws(()=>renderQueueTemplate(t,{name:'bad\r\nvalue'}),TemplateContractError)
 assert.equal(renderQueueTemplate(t,{name:'Ada'}).subject,'Fixture Ada')
})
test('birthday personal and team templates use distinct producer names',()=>{
 assert.equal(renderQueueTemplate(template('birthday_personal',['member_name']),{member_name:'Ada',birthday_person_id:'fixture',birthday_year:2026}).html,'<p>Ada</p>')
 assert.equal(renderQueueTemplate(template('birthday_team',['birthday_person']),{birthday_person:'Ada',birthday_person_id:'fixture',birthday_year:2026}).html,'<p>Ada</p>')
 assert.throws(()=>renderQueueTemplate(template('birthday_team',['birthday_person']),{member_name:'Deniz'}),TemplateContractError)
})

import { safeDeliveryReason } from '../lib/deliveryState'
test('template rejection reasons remain actionable without exposing parameter values',()=>{
  assert.equal(safeDeliveryReason('Template contract rejected: missing_parameter'),'Zorunlu şablon parametresi eksik veya geçersiz.')
  assert.notEqual(safeDeliveryReason('Template contract rejected: secret-value'),'Template contract rejected: secret-value')
})

test('portal messages escape names and restrict links to their own task or ticket', () => {
  const id = '10000000-0000-4000-8000-000000000001'
  const t = {...template('portal_task_assigned', []), html_content: '<a href="{{portal_url}}">{{task_name}}</a>'}
  const params = {task_id: id, member_name: 'Ada', task_name: 'A < B & C', deadline: '12.12.2030', portal_url: 'https://portal.example.invalid/?task=' + id}
  assert.equal(renderQueueTemplate(t, params).html, '<a href="' + params.portal_url + '">A &lt; B &amp; C</a>')
  for (const link of [params.portal_url + '&extra=1', 'http://portal.example.invalid/?task=' + id, params.portal_url.replace('task=', 'ticket='), 'https://name@portal.example.invalid/?task=' + id]) {
    assert.throws(() => renderQueueTemplate(t, {...params, portal_url: link}), TemplateContractError)
  }
})
