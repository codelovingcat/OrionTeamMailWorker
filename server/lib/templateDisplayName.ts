import type { SupabaseClient } from '@supabase/supabase-js'

const englishNames = new Map<string, string>(Object.entries({
  welcome_member: 'Member Welcome',
  task_assigned: 'Task Assignment',
  portal_task_assigned: 'Task Assignment',
  portal_task_reminder: 'Task Reminder',
  portal_task_overdue: 'Task Overdue',
  task_reminder: 'Task Reminder',
  task_overdue: 'Task Overdue',
  portal_ticket_confirmed: 'Event Ticket Confirmation',
  project_member: 'Project Membership',
  department_member: 'Department Membership',
  area_member: 'Area Membership',
  member_area_assigned: 'Area Assignment',
  speaker_invite: 'Speaker Invitation',
  event_speaker: 'Event Speaker',
  event_staff_member: 'Event Staff',
  announcement_general: 'General Announcement',
  announcement_member: 'Member Announcement',
  birthday_personal: 'Personal Birthday',
  birthday_team: 'Team Birthday',
  manual_compose: 'Manual Email',
  event_registration_confirmed: 'Event Registration Confirmation',
}))

export function templateDisplayName(code: string, storedName?: string | null): string {
  return englishNames.get(code) ?? (storedName?.trim() || code.split(/[_-]+/).filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join(' ') || 'Unknown Template')
}

export async function templateNamesFor(db: SupabaseClient, codes: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(codes)].filter(code => !englishNames.has(code))
  if (!unique.length) return new Map()
  try {
    const { data, error } = await db.from('email_templates').select('template_code,template_name').in('template_code', unique)
    if (!error) return new Map((data ?? []).map(row => [row.template_code, row.template_name]))
  } catch { /* Display metadata must not hide delivery status. */ }
  return new Map()
}
