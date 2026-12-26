/**
 * Adapters from the planner's `{window, day, data, publishAt}` to the v2 round-post builders.
 *
 * Each keeps the wait its v1 builder had in plan.mjs, word for word in effect: the table waits for
 * the previous round to finish, and everything that names a winner waits for settlement, which
 * `topPlayers` signals (its endpoint 404s GAMEWEEK_NOT_SETTLED until bonus points are entered). A
 * v2 card must never be authored earlier than the v1 card it replaces.
 */

import { hoursUntil } from './labels.mjs'
import { winnerCard } from './cards.mjs'
import { deadlineStoryV2Card, previewV2Card } from './cards-v2-match.mjs'
import { priceDayV2Card } from './cards-v2-tips.mjs'
import {
  buildUpV2Card,
  deadlineV2Card,
  leagueTableTonightV2Card,
  leagueTableV2Card,
  playerOfRoundV2Card,
  podiumV2Card,
  questionV2Card,
  teamOfWeekV2Card,
  topPlayersV2Card,
  winnerV2Card,
} from './cards-v2-round.mjs'

function need(value, what) {
  const empty = value == null || (Array.isArray(value) && value.length === 0)
  if (empty) throw new Error(`no ${what} available yet`)
  return value
}

/**
 * `captainCandidates` comes from a price-sorted read that carries club CODES and site-relative
 * photos; the market read has the Arabic club name and the absolute photo, so take both from it.
 */
function withPhotos(players, market) {
  const byId = new Map((market ?? []).map((p) => [p.id, p]))
  return players.map((p) => ({ ...p, clubShort: byId.get(p.id)?.clubShort ?? p.clubShort, photoUrl: byId.get(p.id)?.photoUrl ?? null }))
}

/**
 * The winner read has no club in it; the round's board does. Matched on name, team and points together,
 * because two managers can share a name, and the shirt on this card is a promise.
 */
function clubOfWinner(winner, { gwStandings, clubs }) {
  const rows = (gwStandings ?? []).filter((r) => r.name === winner.name && r.teamName === winner.teamName && r.gwPts === winner.gwPts)
  return rows.length === 1 ? ((clubs ?? []).find((c) => c.id === rows[0].favoriteClubId) ?? null) : null
}

export const ROUND_V2_BUILDERS = {
  questionV2: ({ window, data }) =>
    questionV2Card({
      gameweek: window.gameweek,
      players: withPhotos(need(data.captainCandidates, 'captain candidates'), data.players),
      fixtures: data.fixtures,
    }),

  buildUpV2: ({ window, data }) =>
    buildUpV2Card({ gameweek: window.gameweek, deadline: window.deadline, fixtures: need(data.fixtures, 'fixtures') }),

  deadlineV2: ({ window, publishAt }) =>
    deadlineV2Card({
      gameweek: window.gameweek,
      deadline: window.deadline,
      publishAt,
      untilDeadline: hoursUntil(publishAt, window.deadline),
    }),

  deadlineStoryV2: ({ window, publishAt }) => deadlineStoryV2Card({ gameweek: window.gameweek, deadline: window.deadline, publishAt }),

  previewV2: ({ window, day, data, publishAt }) =>
    previewV2Card({
      gameweek: window.gameweek,
      fixtures: day.fixtures,
      standings: data.standings,
      seasonFixtures: data.seasonFixtures,
      predicted: data.predictedFixtures,
      publishAt,
    }),

  // The middle day's weekly price card: the same design as the off day's, over the 168h window.
  priceChangesV2: ({ data }) => priceDayV2Card({ date: null, changes: need(data.priceChanges, 'price moves'), label: 'آخر أسبوع' }),

  leagueTableV2: ({ window, data }) => {
    const unplayed = (data.previousFixtures ?? []).filter((f) => f.status !== 'FINISHED').length
    if (unplayed) throw new Error(`the previous round still has ${unplayed} fixture(s) to play`)
    return leagueTableV2Card({ rows: need(data.standings, 'league table'), roundsDone: window.gameweek - 1 })
  },

  /**
   * Tonight's table: once the day's last match is over, and only when the table counts it. The two are
   * read separately, so for a moment the results can be in and the table still be this morning's.
   */
  leagueTableTonightV2: ({ day, data }) => {
    const fixtures = need(day.fixtures, 'fixtures')
    const unplayed = fixtures.filter((f) => f.status !== 'FINISHED').length
    if (unplayed) throw new Error(`${unplayed} of ${fixtures.length} fixtures that day are not finished`)
    const rows = need(data.standings, 'league table')
    const played = (club) => (data.seasonFixtures ?? []).filter((f) => f.status === 'FINISHED' && (f.home === club || f.away === club)).length
    const behind = fixtures.flatMap((f) => [f.home, f.away]).find((club) => rows.find((r) => r.club === club)?.p !== played(club))
    if (behind) throw new Error(`the table does not count tonight's match of ${behind} yet`)
    return leagueTableTonightV2Card({ rows, date: fixtures[0].kickoffAt })
  },

  // An eleven is the card we want; a round whose winner read carries no XI still gets the v1 stat
  // card rather than no prize post at all, exactly as before.
  winnerV2: ({ window, data }) => {
    need(data.topPlayers, 'settled gameweek')
    const winner = need(data.shirtWinner, 'shirt winner')
    return Array.isArray(winner.xi) && winner.xi.length === 11
      ? winnerV2Card({ gameweek: window.gameweek, winner, club: clubOfWinner(winner, data) })
      : winnerCard({ gameweek: window.gameweek, winner })
  },

  podiumV2: ({ window, data }) => {
    need(data.topPlayers, 'settled gameweek')
    return podiumV2Card({ gameweek: window.gameweek, rows: need(data.gwStandings, 'gameweek board') })
  },

  playerOfRoundV2: ({ window, data }) =>
    playerOfRoundV2Card({ gameweek: window.gameweek, player: need(data.topPlayers, 'gameweek points')[0] }),

  topPlayersV2: ({ window, data }) => topPlayersV2Card({ gameweek: window.gameweek, players: need(data.topPlayers, 'gameweek points') }),

  teamOfWeekV2: ({ window, data }) => teamOfWeekV2Card({ gameweek: window.gameweek, team: need(data.teamOfWeek, 'gameweek team') }),
}
