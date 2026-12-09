import axios from 'axios'
import { createHash } from 'node:crypto'
import type { BrevoStatus } from '../../src/lib/brevoStatus'

export function connectionStatus(status: number, body: unknown): BrevoStatus {
  if (status === 200) return 'connected'
  if (status !== 401 && status !== 403) return 'unavailable'
  const message = body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message.slice(0, 1200).toLowerCase() : ''
  if (/unrecogni[sz]ed ip|unauthori[sz]ed ip|ip address.{0,64}(?:not authori[sz]ed|not allowed|not whitelisted)|(?:whitelist|authori[sz]e) (?:this |your )?ip/.test(message)) return 'ip_blocked'
  if (/(?:key|api[-_ ]?key) (?:not found|is invalid|has expired|is not valid|is inactive)|invalid api[-_ ]?key/.test(message)) return 'invalid_key'
  return status === 401 ? 'auth_rejected' : 'access_denied'
}

async function checkAccount(key: string): Promise<BrevoStatus> {
  try {
    // A fixed, read-only endpoint. Never forward credentials on redirects.
    const response = await axios.get('https://api.brevo.com/v3/account', {
      headers: { 'api-key': key }, timeout: 4500, maxRedirects: 0,
      maxContentLength: 131072, validateStatus: () => true,
    })
    return connectionStatus(response.status, response.data)
  } catch { return 'unavailable' }
}

export function createBrevoProbe(check = checkAccount, now = Date.now) {
  let cache: { fingerprint: string; until: number; result: Promise<BrevoStatus> } | undefined
  return (key: string): Promise<BrevoStatus> => {
    if (!key.trim()) return Promise.resolve('missing_key')
    const fingerprint = createHash('sha256').update(key).digest('hex')
    if (cache && cache.fingerprint === fingerprint && now() < cache.until) return cache.result
    const result = check(key)
    cache = { fingerprint, until: now() + 30_000, result }
    return result
  }
}
export const checkBrevoConnection = createBrevoProbe()
