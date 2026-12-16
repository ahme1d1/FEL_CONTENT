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
  joinAppV2Card,
  leaderboardV2Card,
  pollV2Card,
  quizAnswerV2Card,
  quizV2Card,
  roundNumbersV2Card,
} from './cards-v2-engage.mjs'

/** How many times this kind has come round before, for a two-kind rotation. */
const turn = (day) => Math.floor(((day.offOrdinal ?? 1) - 1) / 2)

const roundsPlayed = (window) => roundCount(Math.max(1, window.gameweek - 1))

/**
 * Cards about the round just played are true only before the next one starts. On a gap day inside
 * a round they would describe a board that is already moving.
 */
function beforeDeadline({ window, day }) {
  if (day.date >= cairoDateOf(window.deadline)) throw new Error(`${window.gameweek} is under way`)
}

const leaders = (stat) => ({ window, data }) =>
  leadersV2Card({ stat, roundsPlayed: roundsPlayed(window), seasonStats: data.seasonStats, players: data.players ?? [] })

const quizInput = ({ window, day, data }) => ({
  players: data.players,
  seasonStats: data.seasonStats,
  gameweek: window.gameweek,
  ordinal: day.offOrdinal ?? 1,
})

export const OFFDAY_BUILDERS = {
  priceDayV2: ({ day, data }) => priceDayV2Card({ date: day.date, changes: data.priceChangesToday }),
  injuriesV2: ({ window, data }) => injuriesV2Card({ gameweek: window.gameweek, players: data.players }),
  differentialsV2: ({ window, day, data }) =>
    differentialsV2Card({ gameweek: window.gameweek, players: data.players, page: turn(day) }),
  mostSelectedV2: ({ window, data }) => mostSelectedV2Card({ gameweek: window.gameweek, players: data.players }),
  bestPicksV2: ({ window, day, data }) => bestPicksV2Card({ gameweek: window.gameweek, players: data.players, rank: turn(day) }),
  difficultyV2: ({ window, data }) => difficultyV2Card({ gameweek: window.gameweek, fixtures: data.fixtures }),

  assistLeadersV2: leaders('assists'),
  goalLeadersV2: leaders('goals'),
  cleanSheetLeadersV2: leaders('cleanSheets'),

  quizV2: (ctx) => quizV2Card(quizInput(ctx)),
  quizAnswerV2: (ctx) => quizAnswerV2Card(quizInput(ctx)),

  pollV2: ({ window, day, data }) =>
    pollV2Card({ standings: data.standings, ordinal: day.offOrdinal ?? 1, roundsPlayed: roundsPlayed(window) }),
  compareV2: ({ window, day, data }) =>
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
}
