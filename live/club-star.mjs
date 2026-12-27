/**
 * After a big club's match: the man with the most points in it, from either side, because the big club may
 * have lost (owner, 2026-12-27). One post a match. It follows the bonus card by some minutes, because those
 * points include the bonus.
 */

import { captionFor } from '../build/author/captions.mjs'
import { matchStarV2Card } from '../build/author/cards-v2-club.mjs'
import { bonusId, isQuiet } from './after-match-plan.mjs'
import { matchPrefix } from './detect.mjs'
import { LINEUP_CLUBS } from './schedule.mjs'

const AFTER_BONUS_MS = 8 * 60_000
/** The owner wants no post about yesterday's match (2026-12-26). */
const SAME_NIGHT_MS = 6 * 60 * 60_000
/** The API gives fifty players at most in one answer, and a match's best may be under fifty others. */
const POSITIONS = ['GK', 'DEF', 'MID', 'FWD']

const starPrefix = (fixture) => `${matchPrefix(fixture.gw, fixture)}-star-`

/** @returns {Array<{fixture: object, id: string}>} the matches whose star may go out now */
export function starsDue({ fixtures, ledger, now }) {
  if (isQuiet(now)) return []
  return fixtures
    .filter((f) => f.status === 'FINISHED' && now - Date.parse(f.kickoffAt) < SAME_NIGHT_MS)
    .filter((f) => LINEUP_CLUBS.has(f.home) || LINEUP_CLUBS.has(f.away))
    .filter((f) => {
      const bonus = ledger.findLast((r) => r.id === bonusId(f))
      return bonus?.state === 'published' && now - Date.parse(bonus.ts) >= AFTER_BONUS_MS
    })
    .filter((f) => !ledger.some((r) => r.id.startsWith(starPrefix(f))))
    .map((fixture) => ({ fixture, id: `${starPrefix(fixture)}fb-feed` }))
}

const pointsOf = async (read, gw) => (await Promise.all(POSITIONS.map((pos) => read(`/gameweeks/${gw}/top-players?live=1&limit=50&pos=${pos}`)))).flat()

export async function readyClubStar({ fixtures, ledger, now, read, log }) {
  for (const { fixture, id } of starsDue({ fixtures, ledger, now })) {
    try {
      const source = matchStarV2Card({ fixture, points: await pointsOf(read, fixture.gw) })
      const vars = { home: fixture.homeClub.short, away: fixture.awayClub.short }
      return [{ kind: 'clubStar', id, fixture, source, caption: captionFor({ kind: 'clubStar', platform: 'facebook', gameweek: fixture.gw, dayIndex: 0, vars }) }]
    } catch (err) {
      log(`  ${id}: not now: ${err.message}`)
    }
  }
  return []
}
