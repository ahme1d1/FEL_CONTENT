/**
 * Every card, by key. A key here is what a source's `card` names and what render-plan passes on.
 *
 * The owner chose each design on 2026-12-26. `ctx` is how a template reaches anything that is not data:
 * `ctx.crest(code)` a club's badge, `ctx.shirt(code)` its shirt or null, `ctx.photo(url)` a player photo,
 * `ctx.cutout(photo)` the same man with no background or null, `ctx.full(photo)` him from head to waist at
 * full size or null, `ctx.appShot(name)` a screen of the app. The renderer inlines them all; tests stub them.
 */

import { absentBands } from './absent.mjs'
import { predictB } from './asks.mjs'
import { bonusColumns } from './bonus.mjs'
import { buildUp, deadline, deadlineStory, podium } from './calm/round.mjs'
import { captainArmband } from './captain-plain.mjs'
import { form, scorers } from './club-form.mjs'
import { reportPoster } from './club-report.mjs'
import { dayTicketsFlat, goldenFaces } from './day-flat.mjs'
import { deliveredPhone } from './delivered.mjs'
import { elevenKits } from './eleven-faces.mjs'
import { compare, joinApp, quizAnswer } from './engage.mjs'
import { lineupBothNames } from './lineup-both.mjs'
import { lineupPoster } from './lineup-poster.mjs'
import { fullTime, goal, halfTime, penaltyMiss, preview } from './live.mjs'
import { clubAbsent, market, question } from './new-posts.mjs'
import { newsPixels } from './news-card.mjs'
import { numbersFlat, quizShadow } from './quiz-flat.mjs'
import { rankingBands } from './round-ranking.mjs'
import { boardSteps, easyEnds, offBlack, priceFloors } from './round-three.mjs'
import { fixturesTickets } from './round-two.mjs'
import { playerOfRound, results, table, topPlayers } from './round.mjs'
import { bestPicks, differentials, leaders, mostSelected } from './tips.mjs'
import { prizePitch } from './winner-prize.mjs'

export const V2_CARDS = {
  // Before the round.
  V2_MATCHDAY: dayTicketsFlat,
  V2_BUILD_UP: buildUp,
  V2_DEADLINE: deadline,
  V2_DEADLINE_STORY: deadlineStory,
  V2_CAPTAIN: captainArmband,
  V2_INJURIES: absentBands,
  V2_MARKET: market,
  V2_GOLDEN_MATCH: goldenFaces,
  V2_PREDICT: predictB,
  V2_PREVIEW: preview,
  // During and after a match.
  V2_LINEUP: lineupPoster,
  V2_LINEUP_BOTH: lineupBothNames,
  V2_GOAL: goal,
  V2_PENALTY_MISS: penaltyMiss,
  V2_RED_CARD: offBlack,
  V2_HALF_TIME: halfTime,
  V2_FULL_TIME: fullTime,
  V2_BONUS: bonusColumns,
  V2_RESULTS: results,
  V2_TABLE: table,
  V2_ROUND_RANKING: rankingBands,
  // After the round.
  V2_WINNER: prizePitch,
  V2_PRIZE_DELIVERED: deliveredPhone,
  V2_PODIUM: podium,
  V2_PLAYER_OF_ROUND: playerOfRound,
  V2_TEAM_OF_WEEK: elevenKits,
  V2_TOP_PLAYERS: topPlayers,
  V2_ROUND_NUMBERS: numbersFlat,
  // Quiet days.
  V2_PRICE_DAY: priceFloors,
  V2_DIFFERENTIALS: differentials,
  V2_MOST_SELECTED: mostSelected,
  V2_BEST_PICKS: bestPicks,
  V2_DIFFICULTY: easyEnds,
  V2_LEADERS: leaders,
  V2_QUIZ: quizShadow,
  V2_QUIZ_ANSWER: quizAnswer,
  V2_COMPARE: compare,
  V2_LEADERBOARD: boardSteps,
  V2_JOIN_APP: joinApp,
  // The three big clubs.
  V2_CLUB_ABSENT: clubAbsent,
  V2_NEWS: newsPixels,
  V2_QUESTION: question,
  V2_CLUB_FORM: form,
  V2_CLUB_SCORERS: scorers,
  V2_CLUB_FIXTURES: fixturesTickets,
  V2_CLUB_REPORT: reportPoster,
}

export function renderCardHtml(card, data, ctx) {
  const template = V2_CARDS[card]
  if (!template) throw new Error(`No v2 template for "${card}". Known: ${Object.keys(V2_CARDS).join(', ')}.`)
  return template(data, ctx)
}
