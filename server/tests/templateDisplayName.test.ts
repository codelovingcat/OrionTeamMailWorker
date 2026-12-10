import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'
import { templateDisplayName, templateNamesFor } from '../lib/templateDisplayName'

test('system codes have readable English labels without modifying the code', () => {
  assert.equal(templateDisplayName('portal_task_assigned', 'Görev atama'), 'Task Assignment')
  assert.equal(templateDisplayName('portal_task_reminder'), 'Task Reminder')
  assert.equal(templateDisplayName('portal_task_overdue'), 'Task Overdue')
  assert.equal(templateDisplayName('area_member'), 'Area Membership')
})
test('custom template labels use saved names and safe fallbacks', () => {
  assert.equal(templateDisplayName('custom_event', '  Workshop Invitation  '), 'Workshop Invitation')
  assert.equal(templateDisplayName('custom_event', ' '), 'Custom Event')
  assert.equal(templateDisplayName('constructor'), 'Constructor')
  assert.equal(templateDisplayName(''), 'Unknown Template')
})
test('metadata lookup is deduplicated and failure leaves labels available', async () => {
  let queries = 0
  const db = { from: (table: string) => {
    assert.equal(table, 'email_templates')
    queries++
    return { select: (fields: string) => {
      assert.equal(fields, 'template_code,template_name')
      return { in: async (field: string, codes: string[]) => {
        assert.equal(field, 'template_code')
        assert.deepEqual(codes, ['custom_event'])
        return { data: [{ template_code: 'custom_event', template_name: 'Workshop' }], error: null }
      }}
    }}
  }} as unknown as SupabaseClient
  assert.equal((await templateNamesFor(db, ['portal_task_assigned'])).size, 0)
  assert.equal(queries, 0)
  assert.equal((await templateNamesFor(db, ['custom_event','custom_event','portal_task_assigned'])).get('custom_event'), 'Workshop')
  assert.equal(queries, 1)
  const unavailable = { from: () => { throw new Error('offline') } } as unknown as SupabaseClient
  assert.equal((await templateNamesFor(unavailable, ['custom_event'])).size, 0)
})
