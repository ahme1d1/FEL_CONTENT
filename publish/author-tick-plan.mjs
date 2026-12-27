/**
 * Should the five-minute tick start an authoring pass? Pure, so it can be tested.
 *
 * author.yml asks GitHub for an hourly run and gets about eight a day. Some cards may be drawn only
 * within four hours of their slot, so a skipped morning costs the post: on 20 Dec 2026 nothing ran
 * between 7:56 AM and 1:46 PM, and the noon post was never made.
 */

import { cairoDateOf } from '../build/author/slots.mjs'

/**
 * No more often than the noon post needs: it can be made from 8:00 AM and the tick begins at 10:00 AM.
 * Every pass holds the queue that posts wait in, and one in fifteen is stuck there for up to seventeen
 * minutes on GitHub's slow package mirror.
 */
const ENOUGH_MS = 2 * 60 * 60_000
const RETRY_FAILED_MS = 55 * 60_000
/**
 * On a match night the pass that draws the results and the table must start after the last whistle, and one
 * from before it proves nothing: on 23 Dec 2026 the results went up at 12:12 AM. Long enough for a pass to
 * finish and for the table to catch up with the last match.
 */
const ENOUGH_WHEN_OWED_MS = 15 * 60_000
const CHASED_FOR_MS = 4 * 60 * 60_000

/**
 * Tonight's matches are over and the results card or the table has not been handed to Facebook.
 *
 * @param {{fixtures: object[], ledger: object[], now: number}} input `ledger` is publish/ledger.jsonl
 */
export function cardsAreOwed({ fixtures, ledger, now }) {
  const recent = fixtures.filter((f) => f.status !== 'POSTPONED' && Date.parse(f.kickoffAt) <= now && now - Date.parse(f.kickoffAt) <= CHASED_FOR_MS)
  if (!recent.length) return false
  const last = recent.reduce((a, b) => (a.kickoffAt >= b.kickoffAt ? a : b))
  const night = cairoDateOf(last.kickoffAt)
  const matches = fixtures.filter((f) => f.status !== 'POSTPONED' && cairoDateOf(f.kickoffAt) === night)
  if (matches.some((f) => f.status !== 'FINISHED')) return false
  const isSent = (kind) =>
    ledger.some((r) => r.state === 'scheduled' && new RegExp(`-d\\d+-${kind}-fb-feed$`).test(r.id) && Date.parse(r.scheduledFor) > Date.parse(last.kickoffAt))
  // A single match has a full-time card of its own, so that night has no results card.
  return !isSent('leagueTable') || (matches.length > 1 && !isSent('results'))
}

/** @param {{runs: Array<{createdAt: string, status: string, conclusion: string}>, matches: object[], now: number, isOwed?: boolean}} input */
export function shouldStartAuthor({ runs, matches, now, isOwed = false }) {
  // The two workflows share one queue, so a pass started now could hold up a crashed watcher's restart.
  if (matches.length > 0) return false
  const isEnough = (run) => {
    if (run.status !== 'completed') return true
    if (run.conclusion === 'cancelled') return false
    return now - Date.parse(run.createdAt) < (isOwed ? ENOUGH_WHEN_OWED_MS : run.conclusion === 'success' ? ENOUGH_MS : RETRY_FAILED_MS)
  }
  return !runs.some(isEnough)
}
