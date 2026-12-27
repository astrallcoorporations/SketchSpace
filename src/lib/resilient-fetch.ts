import { toast } from 'sonner'

const RETRY_DELAYS_MS = [1000, 3000, 7000]
const SLOW_AFTER_MS = 6000
const TOAST_ID = 'server-waking'

let slowRequests = 0

/** The database sleeps when nobody has used it for a while, and the first requests after that fail or
 *  hang. Reads are retried until it is up; writes never are, because one may have landed. */
export const resilientFetch: typeof fetch = async (input, init) => {
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') return fetch(input, init)

  let slow = false
  const timer = setTimeout(() => {
    slow = true
    slowRequests += 1
    toast.loading('Waking the studio up. This can take a minute.', { id: TOAST_ID, duration: Infinity })
  }, SLOW_AFTER_MS)

  try {
    for (let attempt = 0; ; attempt++) {
      const last = attempt === RETRY_DELAYS_MS.length
      try {
        const res = await fetch(input, init)
        if (res.status < 502 || last) return res
      } catch (e) {
        if (last || init?.signal?.aborted) throw e
      }
      await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]))
    }
  } finally {
    clearTimeout(timer)
    if (slow) {
      slowRequests -= 1
      if (slowRequests === 0) toast.dismiss(TOAST_ID)
    }
  }
}
