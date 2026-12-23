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

const lastState = (ledger, id) => ledger.findLast((r) => r.id === id)?.state ?? null
const fullTimeState = (fixture, ledger) => lastState(ledger, fullTimeId(fixture.gw, fixture))

export function matchesToWatch({ fixtures, ledger, now }) {
  return fixtures.filter((f) => {
    if (f.status === 'POSTPONED') return false
    const sinceKickoff = now - Date.parse(f.kickoffAt)
    return sinceKickoff >= -LEAD_MS && sinceKickoff <= GIVE_UP_MS && fullTimeState(f, ledger) === null
  })
}

/** Matches whose own result card is really on the page. A claim or a skip is not one. */
export const publishedFullTimes = ({ fixtures, ledger }) => fixtures.filter((f) => fullTimeState(f, ledger) === 'published')
