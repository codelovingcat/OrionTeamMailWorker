import type { EmailTemplate } from '../../src/lib/types'
import { escapeHtml, renderSubject, renderTemplate } from '../../src/lib/templateEngine'

// Observed producer contract, aligned with Task Manager #103 and its SQL triggers.
// Additional active templates still need every placeholder defined in their own content.
export function isPortalTemplate(code: string): boolean {
  return code === 'portal_task_assigned' || code === 'portal_task_reminder' || code === 'portal_task_overdue' || code === 'portal_ticket_confirmed'
}

export const producerContract: Readonly<Record<string, readonly string[]>> = {
  welcome_member: ['member_name','join_date'],
  task_assigned: ['member_name','task_name','deadline'],
  portal_task_assigned: ['member_name', 'task_name', 'deadline', 'task_id', 'portal_url'],
  portal_task_reminder: ['member_name', 'task_name', 'deadline', 'task_id', 'portal_url'],
  portal_task_overdue: ['member_name', 'task_name', 'deadline', 'task_id', 'portal_url'],
  portal_ticket_confirmed: ['member_name', 'event_name', 'ticket_id', 'portal_url'],
  area_member: ['member_name','area_name'],
  member_area_assigned: ['member_name','area_name'],
  department_member: ['member_name','department_name'],
  project_member: ['member_name','project_name'],
  birthday_personal: ['member_name'],
  birthday_team: ['birthday_person'],
  announcement_general: ['member_name','announcement_title','announcement_description'],
  announcement_member: ['member_name','announcement_title','announcement_body'],
  event_speaker: ['speaker_name','event_name','event_date','event_location'],
  event_staff_member: ['member_name','event_name','event_date','event_location'],
  manual_compose: ['subject','html_content'],
}
export class TemplateContractError extends Error {
  constructor(public readonly code: 'inactive'|'missing_parameter'|'invalid_template'|'invalid_subject') {
    super('Template contract rejected: '+code)
  }
}
export function requiredParameters(template: Pick<EmailTemplate,'template_code'|'subject'|'html_content'>): string[] {
  return [...new Set([...(Object.prototype.hasOwnProperty.call(producerContract,template.template_code) ? producerContract[template.template_code] : []),
    ...[...template.subject.matchAll(/\{\{\s*(\w+)\s*\}\}/g),...template.html_content.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(m=>m[1])])]
}
export function renderQueueTemplate(template: EmailTemplate, params: unknown) {
  if (!template.is_active) throw new TemplateContractError('inactive')
  if (!params || typeof params!=='object' || Array.isArray(params) || !template.subject.trim() || !template.html_content.trim())
    throw new TemplateContractError('invalid_template')
  const values=params as Record<string,unknown>
  const normalized:Record<string,string>=Object.create(null)
  for(const key of requiredParameters(template)){
    const value=Object.prototype.hasOwnProperty.call(values,key)?values[key]:undefined
    if((typeof value!=='string' && typeof value!=='number') || (typeof value==='number' && !Number.isFinite(value)) || !String(value).trim())
      throw new TemplateContractError('missing_parameter')
    normalized[key]=String(value)
  }
  const subject=renderSubject(template.subject,normalized)
  if(!subject.trim() || /[\r\n\x00]/.test(subject)) throw new TemplateContractError('invalid_subject')
  let htmlParams = normalized
  if (isPortalTemplate(template.template_code)) {
    const selector = template.template_code === 'portal_ticket_confirmed' ? 'ticket' : 'task'
    const id = normalized[selector + '_id']
    let url: URL
    try { url = new URL(normalized.portal_url) } catch { throw new TemplateContractError('invalid_template') }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
        url.protocol !== 'https:' || url.port || normalized.portal_url !== url.origin + '/?' + selector + '=' + id) {
      throw new TemplateContractError('invalid_template')
    }
    htmlParams = Object.fromEntries(Object.entries(normalized).map(([key, value]) => [key, escapeHtml(value)]))
  }
  const html=renderTemplate(template.html_content,htmlParams)
  if(!html.trim()) throw new TemplateContractError('invalid_template')
  return {subject,html}
}
