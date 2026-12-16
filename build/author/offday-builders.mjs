/**
 * The off-day slate's builders, keyed by the `card` a calendar entry names. Each adapts the
 * planner's `{window, day, data}` to one card builder and lets that builder's refusal through.
 *
 * `day.offOrdinal` is the day's place in the gap. Builders whose data does not move between rounds
 * use it to page (the next three differentials, the next comparison, the next poll question), so a
 * card that comes round again in a long gap shows something new rather than the same picture.
 */

import { cairoDateOf } from './slots.mjs'
import { roundCount } from './labels.mjs'
import {
  bestPicksV2Card,
  differentialsV2Card,
  difficultyV2Card,
  injuriesV2Card,
  leadersV2Card,
  mostSelectedV2Card,
  priceDayV2Card,
} from './cards-v2-tips.mjs'
import {
  compareV2Card,
  goldenMatchV2Card,
  joinAppV2Card,
  predictV2Card,
  leaderboardV2Card,
  pollV2Card,
  quizAnswerV2Card,
  quizV2Card,
  roundNumbersV2Card,
} from './cards-v2-engage.mjs'

/**
 * Which page of its data a paging card shows today: the day's own place in the break.
 *
 * Not "how many times this kind ran before": a fall-through can put the same kind on two days in
 * a row, and counting its turns would hand both days the same page. Keyed on the day, every day
 * reads a different page, so no card is ever drawn twice in a break (owner call, 2026-12-16). Some
 * pages are skipped; a card that runs out of pages is refused and its slot goes quiet.
 */
const turn = (day) => (day.offOrdinal ?? 1) - 1

const roundsPlayed = (window) => roundCount(Math.max(1, window.gameweek - 1))

/**
 * Cards about the round just played, and cards that advise for the coming one («قبل الجولة 12»,
 * the next opponent, fixture difficulty), are true only before that round starts. On a gap day
 * inside a round they would describe a board that is moving and a «next match» already played.
 * Returns undefined so a builder can read `beforeDeadline(ctx) ?? build()`.
 */
function beforeDeadline({ window, day }) {
  if (day.date >= cairoDateOf(window.deadline)) throw new Error(`gameweek ${window.gameweek} is under way`)
}

const leaders = (stat) => ({ window, data }) =>
  leadersV2Card({ stat, roundsPlayed: roundsPlayed(window), seasonStats: data.seasonStats, players: data.players ?? [] })

const quizInput = ({ window, day, data }) => ({
  players: data.players,
  seasonStats: data.seasonStats,
  gameweek: window.gameweek,
  ordinal: day.offOrdinal ?? 1,
  used: data.usedQuizPlayers ?? [],
})

export const OFFDAY_BUILDERS = {
  // Dated by when the moves were READ, not by the slot: the card is a snapshot of the 24h before
  // that read, and dating it by the slot would put yesterday's moves under today's date.
  priceDayV2: ({ data }) =>
    priceDayV2Card({ date: cairoDateOf(data.fetchedAt ?? new Date().toISOString()), changes: data.priceChangesToday }),
  injuriesV2: ({ window, day, data }) => beforeDeadline({ window, day }) ?? injuriesV2Card({ gameweek: window.gameweek, players: data.players }),
  differentialsV2: ({ window, day, data }) =>
    beforeDeadline({ window, day }) ??
    differentialsV2Card({ gameweek: window.gameweek, players: data.players, page: turn(day) }),
  mostSelectedV2: ({ window, day, data }) => beforeDeadline({ window, day }) ?? mostSelectedV2Card({ gameweek: window.gameweek, players: data.players }),
  bestPicksV2: ({ window, day, data }) => beforeDeadline({ window, day }) ?? bestPicksV2Card({ gameweek: window.gameweek, players: data.players, rank: turn(day) }),
  difficultyV2: ({ window, day, data }) => beforeDeadline({ window, day }) ?? difficultyV2Card({ gameweek: window.gameweek, fixtures: data.fixtures }),

  assistLeadersV2: leaders('assists'),
  goalLeadersV2: leaders('goals'),
  cleanSheetLeadersV2: leaders('cleanSheets'),

  quizV2: (ctx) => quizV2Card(quizInput(ctx)),
  quizAnswerV2: (ctx) => quizAnswerV2Card(quizInput(ctx)),

  pollV2: ({ window, day, data }) =>
    pollV2Card({ standings: data.standings, turn: turn(day), roundsPlayed: roundsPlayed(window) }),
  compareV2: ({ window, day, data }) =>
    beforeDeadline({ window, day }) ??
    compareV2Card({ gameweek: window.gameweek, players: data.players, fixtures: data.fixtures, pair: turn(day) }),

  leaderboardV2: (ctx) => {
    beforeDeadline(ctx)
    return leaderboardV2Card({ rows: ctx.data.leaderboard, roundsPlayed: roundsPlayed(ctx.window) })
  },
  roundNumbersV2: (ctx) => {
    beforeDeadline(ctx)
    const { window, data } = ctx
    return roundNumbersV2Card({
      gameweek: window.gameweek - 1,
      fixtures: data.previousFixtures,
      topPlayer: data.previousRound?.topPlayer,
      topManager: data.previousRound?.topManager,
    })
  },

  joinAppV2: () => joinAppV2Card(),

  predictV2: (ctx) =>
    beforeDeadline(ctx) ?? predictV2Card({ gameweek: ctx.window.gameweek, fixtures: ctx.data.fixtures, page: turn(ctx.day) }),
  goldenMatchV2: (ctx) =>
    beforeDeadline(ctx) ??
    goldenMatchV2Card({ gameweek: ctx.window.gameweek, fixtures: ctx.data.fixtures, standings: ctx.data.standings }),
}
