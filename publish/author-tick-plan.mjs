/**
 * Should the five-minute tick start an authoring pass? Pure, so it can be tested.
 *
 * author.yml asks GitHub for an hourly run and gets about eight a day. Some cards may be drawn only
 * within four hours of their slot, so a skipped morning costs the post: on 20 Dec 2026 nothing ran
 * between 7:56 AM and 1:46 PM, and the noon post was never made.
 */

/**
 * No more often than the noon post needs: it can be made from 8:00 AM and the tick begins at 10:00 AM.
 * Every pass holds the queue that posts wait in, and one in fifteen is stuck there for up to seventeen
 * minutes on GitHub's slow package mirror.
 */
const ENOUGH_MS = 2 * 60 * 60_000
const RETRY_FAILED_MS = 55 * 60_000

/** @param {{runs: Array<{createdAt: string, status: string, conclusion: string}>, matches: object[], now: number}} input */
export function shouldStartAuthor({ runs, matches, now }) {
  // The two workflows share one queue, so a pass started now could hold up a crashed watcher's restart.
  if (matches.length > 0) return false
  const isEnough = (run) => {
    if (run.status !== 'completed') return true
    if (run.conclusion === 'cancelled') return false
    return now - Date.parse(run.createdAt) < (run.conclusion === 'success' ? ENOUGH_MS : RETRY_FAILED_MS)
  }
  return !runs.some(isEnough)
}
