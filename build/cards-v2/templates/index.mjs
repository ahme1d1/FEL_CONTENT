/**
 * Every v2 card, by key. A key here is what a source's `card` names and what render-plan passes on.
 *
 * `ctx` is how a template reaches anything that is not data: `ctx.crest(code)` returns an image
 * URL for a club code, `ctx.shirt(code)` one for its kit or null when we have none, and `ctx.photo(url)` one for a player photo. The renderer provides inlined
 * data URLs; tests provide stubs. Templates never touch the disk or the network.
 */

import { matchday, results } from './fixtures.mjs'
import { fullTime, goal } from './live.mjs'
import { deadlineStory, preview } from './match.mjs'
import { halfTime, lineup, penaltyMiss, redCard } from './incidents.mjs'
import { bestPicks, differentials, difficulty, injuries, leaders, mostSelected, priceDay } from './tips.mjs'
import { buildUp, captain, deadline, playerOfRound, podium, table, teamOfWeek, topPlayers, winner } from './round.mjs'
import { compare, goldenMatch, joinApp, leaderboard, poll, predict, quiz, quizAnswer, roundNumbers } from './engage.mjs'

export const V2_CARDS = {
  V2_MATCHDAY: matchday,
  V2_RESULTS: results,
  // The off-day slate (2026-12-16).
  V2_PRICE_DAY: priceDay,
  V2_INJURIES: injuries,
  V2_DIFFERENTIALS: differentials,
  V2_MOST_SELECTED: mostSelected,
  V2_BEST_PICKS: bestPicks,
  V2_DIFFICULTY: difficulty,
  V2_LEADERS: leaders,
  V2_QUIZ: quiz,
  V2_QUIZ_ANSWER: quizAnswer,
  V2_POLL: poll,
  V2_COMPARE: compare,
  V2_LEADERBOARD: leaderboard,
  V2_ROUND_NUMBERS: roundNumbers,
  V2_JOIN_APP: joinApp,
  V2_PREDICT: predict,
  V2_GOLDEN_MATCH: goldenMatch,
  // The round's own posts (2026-12-16).
  V2_CAPTAIN: captain,
  V2_BUILD_UP: buildUp,
  V2_DEADLINE: deadline,
  V2_TABLE: table,
  V2_WINNER: winner,
  V2_PODIUM: podium,
  V2_PLAYER_OF_ROUND: playerOfRound,
  V2_TOP_PLAYERS: topPlayers,
  V2_TEAM_OF_WEEK: teamOfWeek,
  // Match day (2026-12-24).
  V2_PREVIEW: preview,
  V2_DEADLINE_STORY: deadlineStory,
  // A match in progress (2026-12-23), posted by live/watch.mjs.
  V2_GOAL: goal,
  V2_FULL_TIME: fullTime,
  V2_RED_CARD: redCard,
  V2_PENALTY_MISS: penaltyMiss,
  V2_HALF_TIME: halfTime,
  V2_LINEUP: lineup,
}

export function renderCardHtml(card, data, ctx) {
  const template = V2_CARDS[card]
  if (!template) throw new Error(`No v2 template for "${card}". Known: ${Object.keys(V2_CARDS).join(', ')}.`)
  return template(data, ctx)
}
