/**
 * The bonus post: which matches are ready for it, and sending it.
 *
 * A match's stats land about 2h10 after kickoff and are looked at again at 2h50. Bonus changed between
 * the two in 1 of the season's first 47 pulls, and a picture cannot be corrected once it is up, so the
 * card waits for the second look. Everything outside comes in through `deps`, as in watch-loop.mjs.
 */

import { bonusCaption, bonusCard } from '../build/author/cards-v2-bonus.mjs'
import { addCairoDays, cairoDateOf, slotInstant } from '../build/author/slots.mjs'
import { nameOf, putUp } from './actions.mjs'
import { matchPrefix } from './detect.mjs'

const AFTER_SECOND_LOOK_MS = (2 * 60 + 55) * 60_000
/** Cairo hours in which the page is quiet. */
const QUIET_FROM_HOUR = 1
const QUIET_TO_HOUR = 12
/** Two hours after the next day opens at noon, nobody is still asking about last night's bonus. */
const STALE_AFTER_NOON_MS = 2 * 60 * 60_000

const cairoHour = (now) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hourCycle: 'h23' }).format(now))
const isQuiet = (now) => cairoHour(now) >= QUIET_FROM_HOUR && cairoHour(now) < QUIET_TO_HOUR
const staleAt = (fixture) => Date.parse(slotInstant(addCairoDays(cairoDateOf(fixture.kickoffAt), 1), '12:00').publishAt) + STALE_AFTER_NOON_MS

export const bonusId = (fixture) => `${matchPrefix(fixture.gw, fixture)}-bonus-fb-feed`

export function matchesForBonus({ fixtures, ledger, now }) {
  if (isQuiet(now)) return []
  const known = new Set(ledger.map((r) => r.id))
  return fixtures.filter(
    (f) => f.status === 'FINISHED' && now - Date.parse(f.kickoffAt) >= AFTER_SECOND_LOOK_MS && now < staleAt(f) && !known.has(bonusId(f)),
  )
}

/** Sends each ready match its card. One with no bonus yet is left for the next run, without a record. */
export async function postBonus({ fixtures, deps }) {
  const { ledger, players, eventsOf, clock, log, notify } = deps
  const alert = { once: async (_key, text) => notify({ text }) }
  for (const fixture of matchesForBonus({ fixtures, ledger: ledger.read(), now: clock.now() })) {
    try {
      const source = bonusCard({ fixture, events: await eventsOf(fixture.id), players })
      await putUp({ id: bonusId(fixture), source, caption: bonusCaption({ fixture }), details: { kind: 'bonus' }, fixture, deps, alert })
    } catch (err) {
      log(`  ${nameOf(fixture)}: not yet: ${err.message}`)
    }
  }
}
