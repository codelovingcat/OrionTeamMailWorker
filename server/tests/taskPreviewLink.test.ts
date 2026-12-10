import {test} from 'node:test'
import assert from 'node:assert/strict'
import {safeTaskPreviewLink,CURRENT_PORTAL_ORIGIN} from '../../src/lib/taskPreviewLink'
const id='10000000-0000-4000-8000-000000000001'
test('task preview only opens the trusted origin and exact selector',()=>{
 const link=CURRENT_PORTAL_ORIGIN+'?task='+id
 assert.equal(safeTaskPreviewLink(link),link)
 for(const bad of [null,'javascript:alert(1)','https://evil.example.invalid/?task='+id,link+'&extra=1',link+'#fragment',link.replace('task=','ticket='),link.replace('https:','http:'),link.replace('https://','https://name@'),CURRENT_PORTAL_ORIGIN+'?task=bad'])assert.equal(safeTaskPreviewLink(bad),null)
 assert.equal(safeTaskPreviewLink('https://new.example.invalid/?task='+id,'https://new.example.invalid/'),'https://new.example.invalid/?task='+id)
 assert.equal(safeTaskPreviewLink(link,'http://bad.example.invalid/'),null)
})
