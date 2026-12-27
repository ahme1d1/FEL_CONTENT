/** Tells the app a player's news. The key goes in a header, never in an address or a log line. */

import { withRetry } from '../publish/retry.mjs'

export function appWriter({ base, key, fetchFn = fetch, sleep }) {
  if (!key) throw new Error('Missing required environment: AVAILABILITY_KEY.')
  return {
    // Setting the same news twice is harmless: the app alerts once per player per round.
    setNews: (change) =>
      withRetry(async () => {
        const res = await fetchFn(`${base}/automation/player-news`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-availability-key': key },
          body: JSON.stringify(change),
        })
        const body = await res.json().catch(() => null)
        if (!res.ok || body?.success === false) throw new Error(`the app refused it: ${body?.error ?? `HTTP ${res.status}`}`)
        return body?.data ?? null
      }, sleep ? { sleep } : {}),
  }
}
