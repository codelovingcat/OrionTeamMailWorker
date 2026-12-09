import { supabase } from './supabaseClient'

async function sessionBeforeAbort(signal: AbortSignal) {
  signal.throwIfAborted()
  let onAbort: () => void = () => {}
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
  })
  try { return await Promise.race([supabase.auth.getSession(), aborted]) }
  finally { signal.removeEventListener('abort', onAbort) }
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = new URL(path, window.location.origin)
  if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
    throw new Error('Invalid API destination')
  }
  const deadline = AbortSignal.timeout(15_000)
  const signal = init.signal ? AbortSignal.any([deadline, init.signal]) : deadline
  try {
    const { data, error } = await sessionBeforeAbort(signal)
    if (error || !data.session) throw new Error('Oturum açmanız gerekiyor')
    const headers = new Headers(init.headers)
    headers.set('Authorization', 'Bearer ' + data.session.access_token)
    return await fetch(url, { ...init, signal, headers, redirect: 'error' })
  } catch (error) {
    if (deadline.aborted) throw new Error('Sunucu zamanında yanıt vermedi. İşlemin durumunu kontrol edin.')
    throw error
  }
}
