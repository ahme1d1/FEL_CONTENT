/**
 * The round's own posts on a match night: the ranking while it is being played, and on its last night the
 * winner and the top three (owner, 2026-12-26: the same night, not noon the next day).
 *
 * They go out from the bonus job and not from author.yml, because that one runs when GitHub feels like it:
 * on 23 Dec the results card it draws went up at 12:12 AM. The calendar still has the winner and the top
 * three the next noon, for a night this job missed (plan.mjs, `postedRound`).
 */

import { captionFor } from '../build/author/captions.mjs'
import { roundRankingV2Card } from '../build/author/cards-v2-round.mjs'
import { ROUND_V2_BUILDERS } from '../build/author/round-builders.mjs'
import { cairoDateOf } from '../build/author/slots.mjs'
import { gameweekLabel } from '../build/author/labels.mjs'
import { putUp } from './actions.mjs'
import { cairoHour } from './after-match-plan.mjs'

const MINUTE_MS = 60_000
/** Kickoff to the ranking: 10:50 PM after an 8:00 PM match, when the second look at the stats is in. */
const RANKING_AFTER_MS = 170 * MINUTE_MS
/**
 * The last look at the stats is 3h10 after kickoff (FEL_API scripts/ops/mac-scheduler), and it can score a
 * settled round again. The winner waits for it (owner, 2026-12-27), with minutes to spare for the pull.
 */
const WINNER_AFTER_MS = 196 * MINUTE_MS
/** The last results card promises the winner «بعد شوية». Past this, the winner stops waiting for it. */
const RESULTS_WAIT_MS = 215 * MINUTE_MS
const PODIUM_AFTER_WINNER_MS = 15 * MINUTE_MS
/** Well inside one night, so yesterday's round is never picked up in the evening. */
const SAME_NIGHT_MS = 12 * 60 * MINUTE_MS
/** An hour later than the bonus posts: a round that settles at 1:00 AM still names its winner that night. */
const NIGHT_ENDS_HOUR = 2
const DAY_OPENS_HOUR = 12
/** The winner of the shirt may be far down the board: on round 4 he was fourth, behind three who played a chip. */
const BOARD_ROWS = 100

const isNightOver = (now) => cairoHour(now) >= NIGHT_ENDS_HOUR && cairoHour(now) < DAY_OPENS_HOUR

const roundTag = (gw) => `gw${String(gw).padStart(2, '0')}`
const roundPostId = (gw, kind) => `${roundTag(gw)}-round-${kind}-fb-feed`
const rankingId = (gw, date) => `${roundTag(gw)}-round-ranking-${date.slice(5).replace('-', '')}-fb-feed`

const lastKickoffOf = (fixtures) => Math.max(...fixtures.map((f) => Date.parse(f.kickoffAt)))
const isOver = (f) => f.status === 'FINISHED'

/** The match night we are in: its round, its matches, and whether the round goes on after it. */
function nightOf({ fixtures, now }) {
  const playable = fixtures.filter((f) => f.status !== 'POSTPONED')
  const tonight = playable.filter((f) => Date.parse(f.kickoffAt) <= now && now - Date.parse(f.kickoffAt) < SAME_NIGHT_MS)
  if (!tonight.length) return null
  const last = tonight.reduce((a, b) => (a.kickoffAt >= b.kickoffAt ? a : b))
  const round = playable.filter((f) => f.gw === last.gw)
  const date = cairoDateOf(last.kickoffAt)
  const matches = round.filter((f) => cairoDateOf(f.kickoffAt) === date)
  return { gw: last.gw, date, matches, lastKickoff: lastKickoffOf(matches), hasMore: round.some((f) => cairoDateOf(f.kickoffAt) > date), round }
}

/** The evening's results card is on the page, or there is none to wait for. */
function resultsAreOut({ gw, matches, lastKickoff }, { scheduled, now }) {
  if (matches.length === 1 || now - lastKickoff >= RESULTS_WAIT_MS) return true
  const isResults = new RegExp(`^${roundTag(gw)}-d\\d+-results-fb-feed$`)
  return scheduled.some((r) => {
    const due = Date.parse(r.scheduledFor)
    return isResults.test(r.id) && r.state === 'scheduled' && due > lastKickoff && due <= now
  })
}

/**
 * What the clock and the records allow now. Whether the numbers are in is `readyRoundPosts`' question.
 *
 * @param {{fixtures: object[], ledger: object[], scheduled: object[], now: number}} input `ledger` is the live
 *   posts' record, `scheduled` the one author.yml keeps of what it handed to Facebook
 * @returns {Array<{kind: string, id: string, gw: number, matches: object[]}>}
 */
export function roundPostsDue({ fixtures, ledger, scheduled, now }) {
  if (isNightOver(now)) return []
  const night = nightOf({ fixtures, now })
  if (!night?.matches.every(isOver)) return []
  const { gw, matches } = night
  const recordOf = (id) => ledger.findLast((r) => r.id === id)
  const post = (kind, id) => (recordOf(id) ? [] : [{ kind, id, gw, matches }])

  if (night.hasMore) return now - night.lastKickoff >= RANKING_AFTER_MS ? post('roundRanking', rankingId(gw, night.date)) : []

  if (!night.round.every(isOver) || now - night.lastKickoff < WINNER_AFTER_MS) return []
  const winnerId = roundPostId(gw, 'winner')
  const winner = recordOf(winnerId)
  if (!winner) return resultsAreOut(night, { scheduled, now }) ? post('winner', winnerId) : []
  return now - Date.parse(winner.ts) >= PODIUM_AFTER_WINNER_MS ? post('podium', roundPostId(gw, 'podium')) : []
}

/**
 * The winner and top three posts that are on the page, or may be. Only a refusal is certain to have left
 * nothing there; anything else posted again at noon could be a second winner.
 */
export const roundPostsUp = ({ gameweek, ledger }) =>
  ['winner', 'podium'].filter((kind) => {
    const last = ledger.findLast((r) => r.id === roundPostId(gameweek, kind))
    return Boolean(last) && last.state !== 'failed'
  })

const rows = (data) => (Array.isArray(data) ? data : (data?.data ?? []))
const boardOf = async (read, gw) => rows(await read(`/gameweeks/${gw}/standings?limit=${BOARD_ROWS}`))
/** `top-players` answers only once the round is settled, which is what makes the board final. */
const settled = (read, gw) => read(`/gameweeks/${gw}/top-players?limit=1`)

/** Each answers `{source, winner}`; `winner` is his name in full, which the card may have had to shorten. */
const SOURCES = {
  roundRanking: async ({ gw, matches, read }) => {
    const nights = await Promise.all(matches.map((f) => read(`/fixtures/${f.id}/events`)))
    const without = nights.filter(({ players }) => !players.some((p) => p.bonus > 0)).length
    if (without) throw new Error(`${without} of ${matches.length} matches have no bonus yet`)
    return { source: roundRankingV2Card({ gameweek: gw, rows: await boardOf(read, gw) }) }
  },
  winner: async ({ gw, read }) => {
    const topPlayers = await settled(read, gw)
    const [clubs, shirtWinner, gwStandings] = await Promise.all([read('/clubs'), read(`/gameweeks/${gw}/shirt-winner`), boardOf(read, gw)])
    const source = ROUND_V2_BUILDERS.winnerV2({ window: { gameweek: gw }, data: { topPlayers, shirtWinner, gwStandings, clubs } })
    return { source, winner: shirtWinner.name }
  },
  podium: async ({ gw, read }) => ({
    source: ROUND_V2_BUILDERS.podiumV2({ window: { gameweek: gw }, data: { topPlayers: await settled(read, gw), gwStandings: await boardOf(read, gw) } }),
  }),
}

/** The due posts whose numbers are in, each with its card and caption. One that is not ready is left for the next look. */
export async function readyRoundPosts({ fixtures, ledger, scheduled, now, read, log }) {
  const ready = []
  for (const { kind, id, gw, matches } of roundPostsDue({ fixtures, ledger, scheduled, now })) {
    try {
      const { source, winner } = await SOURCES[kind]({ gw, matches, read })
      if (source.engine !== 'v2') throw new Error('it has no picture in the new design; noon posts the old one')
      const caption = captionFor({ kind, platform: 'facebook', gameweek: gw, dayIndex: 0, vars: { winner } })
      ready.push({ kind, id, gw, source, caption })
    } catch (err) {
      log(`  ${id}: not yet: ${err.message}`)
    }
  }
  return ready
}

/** What an alert calls a post that is about a round and not a match. */
const asFixture = ({ kind, gw }) => ({ home: roundTag(gw), away: kind, homeClub: { short: gameweekLabel(gw) }, awayClub: { short: kind } })

export async function postRoundNight({ posts, deps }) {
  const alert = { once: async (_key, text) => deps.notify({ text }) }
  for (const post of posts) {
    await putUp({ id: post.id, source: post.source, caption: post.caption, details: { kind: post.kind }, fixture: asFixture(post), deps, alert })
  }
}
