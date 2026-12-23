/**
 * Which matches need a watcher right now, and which results it has already posted.
 *
 * Pure over (fixtures, ledger, clock). The same answer starts the watcher (publish.yml's five-minute
 * tick), keeps it running, and lets it stop, so there is one definition of "a match is on".
 */

import { fullTimeId } from './detect.mjs'

const LEAD_MS = 15 * 60_000
/** Kickoff to give-up. A match with long stoppages ends well inside it; a page stuck on «live» must not hold a runner. */
const GIVE_UP_MS = 3.5 * 60 * 60_000
/** A last-minute goal can still be taken away, or a score corrected, just after the result is up. */
const FOLLOW_UP_MS = 10 * 60_000

const fullTimeRecord = (fixture, ledger) => ledger.findLast((r) => r.id === fullTimeId(fixture.gw, fixture)) ?? null

/** @param {{followUp?: boolean}} input `followUp` keeps a match ten minutes past its result card */
export function matchesToWatch({ fixtures, ledger, now, followUp = false }) {
  return fixtures.filter((f) => {
    if (f.status === 'POSTPONED') return false
    const sinceKickoff = now - Date.parse(f.kickoffAt)
    if (sinceKickoff < -LEAD_MS || sinceKickoff > GIVE_UP_MS) return false
    const result = fullTimeRecord(f, ledger)
    return result === null || (followUp && now - Date.parse(result.ts) <= FOLLOW_UP_MS)
  })
}

/** Result cards that are really on the page: a claim, a skip or a refusal is not one. */
const IS_UP = new Set(['published', 'corrected'])
export const publishedFullTimes = ({ fixtures, ledger }) => fixtures.filter((f) => IS_UP.has(fullTimeRecord(f, ledger)?.state))
