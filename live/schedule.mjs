/**
 * Which matches need a watcher right now, and which results it has already posted.
 *
 * Pure over (fixtures, ledger, clock). The same answer starts the watcher (publish.yml's five-minute
 * tick), keeps it running, and lets it stop, so there is one definition of "a match is on".
 */

import { fullTimeId } from './detect.mjs'

/** The clubs whose line-ups get a card (owner, 2026-12-23): the three most followed. */
export const LINEUP_CLUBS = new Set(['AHL', 'ZAM', 'PYR'])

const LEAD_MS = 15 * 60_000
/**
 * Line-ups come out about an hour before kickoff. The watcher logs the minute FilGoal first shows each
 * one; correct this from those.
 */
const LINEUP_LEAD_MS = 90 * 60_000
/** A watcher needs a few minutes to start, so nobody hands over closer to a kickoff than this. */
const HANDOVER_MS = 10 * 60_000
/** Kickoff to give-up. A match with long stoppages ends well inside it; a page stuck on «live» must not hold a runner. */
const GIVE_UP_MS = 3.5 * 60 * 60_000
/** A last-minute goal can still be taken away, or a score corrected, just after the result is up. */
const FOLLOW_UP_MS = 10 * 60_000

const fullTimeRecord = (fixture, ledger) => ledger.findLast((r) => r.id === fullTimeId(fixture.gw, fixture)) ?? null

const leadOf = ({ home, away }) => (LINEUP_CLUBS.has(home) || LINEUP_CLUBS.has(away) ? LINEUP_LEAD_MS : LEAD_MS)

/** @param {{followUp?: boolean}} input `followUp` keeps a match ten minutes past its result card */
export function matchesToWatch({ fixtures, ledger, now, followUp = false }) {
  return fixtures.filter((f) => {
    if (f.status === 'POSTPONED') return false
    const sinceKickoff = now - Date.parse(f.kickoffAt)
    if (sinceKickoff < -leadOf(f) || sinceKickoff > GIVE_UP_MS) return false
    const result = fullTimeRecord(f, ledger)
    return result === null || (followUp && now - Date.parse(result.ts) <= FOLLOW_UP_MS)
  })
}

/** Nothing is in play and nothing is about to be: the one safe time for a watcher to be replaced. */
export const isQuietMoment = ({ active, now }) => active.every((f) => Date.parse(f.kickoffAt) - now >= HANDOVER_MS)

/** Result cards that are really on the page: a claim, a skip or a refusal is not one. */
const IS_UP = new Set(['published', 'corrected'])
export const publishedFullTimes = ({ fixtures, ledger }) => fixtures.filter((f) => IS_UP.has(fullTimeRecord(f, ledger)?.state))
