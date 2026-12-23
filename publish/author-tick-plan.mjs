/**
 * Should the five-minute tick start an authoring pass? Pure, so it can be tested.
 *
 * author.yml asks GitHub for an hourly run and gets about eight a day. Some cards may be drawn only
 * within four hours of their slot, so a skipped morning costs the post: on 20 Dec 2026 nothing ran
 * between 7:56 AM and 1:46 PM, and the noon post was never made.
 */

const HOURLY_MS = 55 * 60_000

/** @param {{runs: Array<{createdAt: string, status: string, conclusion: string}>, matches: object[], now: number}} input */
export function shouldStartAuthor({ runs, matches, now }) {
  // The two workflows share one queue, so a pass started now could hold up a crashed watcher's restart.
  if (matches.length > 0) return false
  const counted = runs.filter((r) => r.conclusion !== 'cancelled')
  return !counted.some((r) => r.status !== 'completed' || now - Date.parse(r.createdAt) < HOURLY_MS)
}
