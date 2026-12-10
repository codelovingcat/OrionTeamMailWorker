import type { SupabaseClient } from '@supabase/supabase-js'
import { schedulerConfigValid, schedulerMode } from './readiness'

export const AUTO_DELIVERY_KEY = 'automatic_delivery_enabled'

// A host with no external scheduler runs a standby internal timer. The timer
// cannot deliver anything until the dedicated persisted switch is explicitly on.
export function panelSchedulerMode(env: NodeJS.ProcessEnv) {
  if (!schedulerConfigValid(env)) return 'disabled'
  return schedulerMode(env) === 'external' ? 'external' : 'internal'
}

export function parseAutomaticDelivery(value: unknown): boolean {
  if (value === null || value === undefined || value === 'false') return false
  if (value === 'true') return true
  throw Error('Invalid automatic delivery setting')
}

export async function readAutomaticDelivery(db: SupabaseClient): Promise<boolean> {
  const { data, error } = await db.from('email_settings').select('setting_value')
    .eq('setting_key', AUTO_DELIVERY_KEY).maybeSingle()
  if (error) throw Error('Automatic delivery setting unavailable')
  return parseAutomaticDelivery(data?.setting_value)
}
