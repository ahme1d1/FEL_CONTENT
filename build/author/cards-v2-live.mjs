/**
 * The two cards a match in progress produces: a goal, and full time. Approved designs "Live goal
 * card" and "Full time card" on the 2026-12-16 canvas.
 *
 * Both leave out what nobody knows yet. The live source lists no assists, and a match has no fantasy
 * totals until our own sync has run, so those two parts of the designs are absent rather than guessed.
 */

import { captionFor } from './captions.mjs'
import { POSITION_NOUN } from './cards-v2-round.mjs'
import { COPY, gameweekLabel } from './labels.mjs'
import { cardName } from './names.mjs'
import { findPlayer } from '../../live/players.mjs'

/** FEL_CORE src/rules/constants.ts: GOAL_POINTS and OWN_GOAL_POINTS. */
const GOAL_POINTS = { GK: 6, DEF: 6, MID: 5, FWD: 4 }
const OWN_GOAL_POINTS = -2

/** Room for a name on a full-time row, beside its minute. Measured by rendering the card. */
const ROW_NAME = { maxChars: 18 }

const CAPTION_KIND = { goal: 'liveGoal', penalty: 'livePenalty', own: 'liveOwnGoal' }
const ROW_NOTE = { goal: '', penalty: 'جزاء', own: 'عكسي' }

/** «للأهلي», «لأسيوط»: the preposition merges with «ال» and only with it. */
const forClub = (name) => (name.startsWith('ال') ? `لل${name.slice(2)}` : `ل${name}`)

/**
 * «الدقيقة 37»: beside the word the ' is noise, and right-to-left text puts it on the wrong side.
 * The marks keep added time as «90+1»; after an Arabic letter it would be drawn «1+90».
 */
const LRM = '\u200E'
const bareMinute = (minute) => {
  const digits = minute.replace("'", '')
  return digits.includes('+') ? `${LRM}${digits}${LRM}` : digits
}

const goalOrdinal = (n) => COPY.goalOrdinals[n - 1] ?? `رقم ${n}`

const teams = (fixture) => ({
  home: fixture.home,
  homeName: fixture.homeClub.short,
  away: fixture.away,
  awayName: fixture.awayClub.short,
})

const clubName = (fixture, code) => (code === fixture.home ? fixture.homeClub.short : fixture.awayClub.short)
const scoringClub = (fixture, side) => (side === 'home' ? fixture.homeClub.short : fixture.awayClub.short)

function goalPoints(goal, player) {
  if (!player) return null
  if (goal.kind === 'own') return String(OWN_GOAL_POINTS)
  return `+${GOAL_POINTS[player.pos]}`
}

/** @param {{player: object|null}} input the scorer in our own data, or null when no one player fits */
export function goalCard({ fixture, goal, number, homeScore, awayScore, player }) {
  const position = player ? [POSITION_NOUN[player.pos]] : []
  return {
    card: 'V2_GOAL',
    engine: 'v2',
    slug: 'goal',
    data: {
      gameweek: gameweekLabel(fixture.gw),
      ...teams(fixture),
      homeScore,
      awayScore,
      side: goal.side,
      kind: goal.kind,
      minute: bareMinute(goal.minute),
      line: `الهدف ${goalOrdinal(number)} ${forClub(scoringClub(fixture, goal.side))}`,
      scorer: {
        name: scorerName({ goal, player }),
        meta: [...position, clubName(fixture, goal.club), ...(goal.kind === 'penalty' ? ['ضربة جزاء'] : [])].join(' · '),
        photo: player?.photoUrl ?? null,
        club: goal.club,
      },
      points: goalPoints(goal, player),
    },
  }
}

export function fullTimeCard({ fixture, match, withScorers, players }) {
  const row = (g) => ({
    name: cardName(findPlayer(players, g)?.name ?? g.name, ROW_NAME),
    minute: g.minute,
    note: ROW_NOTE[g.kind],
  })
  const side = (s) => (withScorers ? match.goals.filter((g) => g.side === s).map(row) : [])
  return {
    card: 'V2_FULL_TIME',
    engine: 'v2',
    slug: 'full-time',
    data: {
      gameweek: gameweekLabel(fixture.gw),
      ...teams(fixture),
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      homeGoals: side('home'),
      awayGoals: side('away'),
    },
  }
}

/* ── captions ── */

/** Spaces around the hyphen keep each number beside its own club once the line runs right to left. */
const scoreLine = (fixture, { homeScore, awayScore }) =>
  `${fixture.homeClub.short} ${homeScore} - ${awayScore} ${fixture.awayClub.short}`

const caption = (kind, fixture, variant, vars) =>
  captionFor({ kind, platform: 'facebook', gameweek: fixture.gw, dayIndex: variant, vars })

const scorerName = ({ goal, player }) => player?.name ?? goal.name

const goalVars = ({ fixture, goal, player, homeScore, awayScore }) => ({
  scorer: scorerName({ goal, player }),
  minute: bareMinute(goal.minute),
  forClub: forClub(scoringClub(fixture, goal.side)),
  club: scoringClub(fixture, goal.side),
  score: scoreLine(fixture, { homeScore, awayScore }),
})

export const goalCaption = (input) =>
  caption(CAPTION_KIND[input.goal.kind], input.fixture, input.homeScore + input.awayScore, goalVars(input))

export const correctedCaption = (input) => caption('goalCorrected', input.fixture, 0, goalVars(input))

export const cancelledCaption = ({ fixture, ...score }) =>
  caption('goalCancelled', fixture, 0, { score: scoreLine(fixture, score) })

export const fullTimeCaption = ({ fixture, match }) =>
  caption('fullTime', fixture, match.homeScore + match.awayScore, { score: scoreLine(fixture, match) })
