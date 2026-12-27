/**
 * After a big club's match: its best man and his points (owner, 2026-12-26). It follows the bonus card by
 * some minutes, because those points include the bonus. When two big clubs meet, one goes after the other.
 */

import { captionFor } from '../build/author/captions.mjs'
import { clubStarV2Card, seenBy } from '../build/author/cards-v2-club.mjs'
import { bonusId, isQuiet } from './after-match-plan.mjs'
import { matchPrefix } from './detect.mjs'
import { LINEUP_CLUBS } from './schedule.mjs'

const APART_MS = 8 * 60_000
/** The owner wants no post about yesterday's match (2026-12-26). */
const SAME_NIGHT_MS = 6 * 60 * 60_000
/** The API gives fifty players at most in one answer, and a club's best may be under fifty others. */
const POSITIONS = ['GK', 'DEF', 'MID', 'FWD']

const starId = (fixture, club) => `${matchPrefix(fixture.gw, fixture)}-star-${club}-fb-feed`

/** @returns {Array<{fixture: object, club: string, id: string}>} whose turn it is, in order; the first with a star to show is the one that goes */
export function starsDue({ fixtures, ledger, now }) {
  if (isQuiet(now)) return []
  const lastOf = (id) => ledger.findLast((r) => r.id === id)
  return fixtures
    .filter((f) => f.status === 'FINISHED' && now - Date.parse(f.kickoffAt) < SAME_NIGHT_MS)
    .flatMap((fixture) => {
      const clubs = [fixture.home, fixture.away].filter((c) => LINEUP_CLUBS.has(c))
      const bonus = lastOf(bonusId(fixture))
      if (!clubs.length || bonus?.state !== 'published') return []
      const before = [bonus, ...clubs.map((c) => lastOf(starId(fixture, c)))].filter(Boolean)
      if (before.some((r) => now - Date.parse(r.ts) < APART_MS)) return []
      return clubs.map((club) => ({ fixture, club, id: starId(fixture, club) })).filter(({ id }) => !lastOf(id))
    })
}

const pointsOf = async (read, gw) => (await Promise.all(POSITIONS.map((pos) => read(`/gameweeks/${gw}/top-players?live=1&limit=50&pos=${pos}`)))).flat()

export async function readyClubStar({ fixtures, ledger, now, read, log }) {
  for (const { fixture, club, id } of starsDue({ fixtures, ledger, now })) {
    try {
      const source = clubStarV2Card({ fixture, club, points: await pointsOf(read, fixture.gw), players: [] })
      const vars = { club: source.data.clubName, opponent: seenBy(club, fixture).opponentName }
      return [{ kind: 'clubStar', id, fixture, source, caption: captionFor({ kind: 'clubStar', platform: 'facebook', gameweek: fixture.gw, dayIndex: 0, vars }) }]
    } catch (err) {
      log(`  ${id}: not now: ${err.message}`)
    }
  }
  return []
}
