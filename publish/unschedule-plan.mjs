/**
 * Which scheduled Facebook posts to pull back out of Meta's queue, and which to leave alone.
 *
 * `schedule-plan.mjs` is deliberately one-way: a post whose latest ledger state is `scheduled` is
 * HELD forever, because that guard is the only thing standing between a re-run and a duplicate on
 * a live brand account. That is right until the card itself changes underneath a post Meta is
 * already holding — then the queue contains a rendering we no longer want to publish, and there is
 * no way to say so.
 *
 * This is that way. It is deliberately narrow: it names posts explicitly rather than inferring
 * them, refuses an id the manifest does not carry, and will not touch a post that has already gone
 * out. Pulling a post from a queue is reversible; deleting one the audience has already seen is not.
 *
 * Pure on purpose — the Graph call and the token live in `schedule-facebook.mjs`.
 */

import { SCHEDULE_FLOOR_MS } from './schedule-plan.mjs'

/**
 * The state written after Meta has let go of a post.
 *
 * Chosen so `selectSchedulable` offers the post again: it is neither `scheduled` (held), `claimed`
 * (crashed) nor a member of that module's TERMINAL set. `unschedule-plan.test.mjs` asserts the
 * round trip rather than trusting this comment, because if it were wrong the post would be deleted
 * at Facebook and never re-sent — the one outcome worse than leaving the stale card up.
 */
export const UNSCHEDULED = 'unscheduled'

/**
 * The state written when a post is pulled AND must not come back.
 *
 * `unscheduled` is deliberately non-terminal, which is right for replacing a card and exactly wrong
 * for retiring a post: the very next authoring pass would re-send what was just deleted. `skipped`
 * is in `schedule-plan.mjs`'s TERMINAL set, so the post is passed over for good.
 *
 * This does NOT stop the post being AUTHORED — the calendar still writes it into the manifest each
 * pass. It stops it reaching Facebook. Retiring it properly is a calendar change.
 */
export const DROPPED = 'skipped'

/** Room for the rest of the run between pulling a post back and sending its replacement. */
const RESEND_MARGIN_MS = 3 * 60_000

/** The most recent recorded entry for a post id, or null. */
function latestEntry(ledger, id) {
  for (let i = ledger.length - 1; i >= 0; i -= 1) {
    if (ledger[i]?.id === id) return ledger[i]
  }
  return null
}

/**
 * @param {{manifest: object, ledger: object[], ids: string[], now?: number, willResend?: boolean}} input
 *   `now` defaults to the clock. A post whose `scheduledFor` is not after it has already been
 *   published by Facebook itself, which writes nothing back — so it still reads `scheduled`.
 * @returns {{toDelete: Array<{id: string, remoteId: string}>, notScheduled: string[], tooClose: string[], unknown: string[]}}
 *
 *   toDelete     - Meta is holding these; delete the remote post, then record UNSCHEDULED
 *   notScheduled - nothing to pull back: never scheduled, or already published
 *   tooClose     - going out within minutes: Meta would not take the replacement, so the queued one stays
 *   unknown      - not in this manifest at all, which is almost always a typo
 */
export function planUnschedule({ manifest, ledger = [], ids = [], now = Date.now(), willResend = false }) {
  const known = new Set((manifest?.posts ?? []).map((p) => p.id))
  const out = { toDelete: [], notScheduled: [], tooClose: [], unknown: [] }

  for (const id of new Set(ids)) {
    if (!known.has(id)) {
      out.unknown.push(id)
      continue
    }

    const entry = latestEntry(ledger, id)
    // Only a post whose LATEST state is `scheduled` is still in the queue. A later `published`
    // means it has gone out, and pulling that is not this tool's job.
    if (entry?.state !== 'scheduled' || !entry.remoteId) {
      out.notScheduled.push(id)
      continue
    }
    // Facebook published it at its time and told nobody: it is live on the page, not queued.
    if (entry.scheduledFor && Date.parse(entry.scheduledFor) <= now) {
      out.notScheduled.push(id)
      continue
    }

    if (willResend && entry.scheduledFor && Date.parse(entry.scheduledFor) - now < SCHEDULE_FLOOR_MS + RESEND_MARGIN_MS) {
      out.tooClose.push(id)
      continue
    }

    out.toDelete.push({ id, remoteId: entry.remoteId })
  }

  return out
}
