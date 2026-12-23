/**
 * The rest of what a match produces: a red card, a missed penalty, half time and a line-up. Approved
 * designs RedCard, PenMiss, HalfTime and Lineup on the 2026-12-16 canvas.
 *
 * Each says only what its source says. Nobody names the keeper on a missed penalty, so no card claims
 * a save, and the line-up gives the kickoff time instead of the design's «an hour before the match»,
 * which is true only when the line-up happens to come out on the hour.
 */

import { bareMinute, caption, clubName, forClub, scoreLine, teams } from './cards-v2-live.mjs'
import { POSITION_NOUN } from './cards-v2-round.mjs'
import { gameweekLabel, inlineClock, kickoffTime } from './labels.mjs'
import { cardName, shortName } from './names.mjs'
import { findPlayer } from '../../live/players.mjs'

/** FEL_CORE src/rules/constants.ts: RED_POINTS (a second yellow costs the same), PEN_MISS_POINTS. */
const RED_POINTS = -3
const PEN_MISS_POINTS = -2

/** Room for a name on the pitch, by how many share the line. Measured by rendering the card. */
const PITCH_NAME = { 1: 24, 2: 24, 3: 20, 4: 15, 5: 11 }

const incidentName = ({ incident, player }) => player?.name ?? incident.name
const versus = (fixture) => `${fixture.homeClub.short} × ${fixture.awayClub.short}`
const minuteOf = (incident) => bareMinute(String(incident.minute))
const clubCodeOf = (fixture, incident) => incident.club ?? fixture[incident.side]

function person({ fixture, incident, player }) {
  const club = clubCodeOf(fixture, incident)
  return {
    name: incidentName({ incident, player }),
    meta: [...(player ? [POSITION_NOUN[player.pos]] : []), clubName(fixture, club)].join(' · '),
    photo: player?.photoUrl ?? null,
    club,
  }
}

const card = (key, slug, fixture, data) => ({ card: key, engine: 'v2', slug, data: { gameweek: gameweekLabel(fixture.gw), ...data } })

export function redCard({ fixture, incident, player }) {
  return card('V2_RED_CARD', 'red-card', fixture, {
    match: versus(fixture),
    minute: minuteOf(incident),
    note: incident.kind === 'secondYellow' ? 'إنذار تاني' : '',
    player: person({ fixture, incident, player }),
    points: String(RED_POINTS),
  })
}

export function penaltyMissCard({ fixture, incident, player }) {
  return card('V2_PENALTY_MISS', 'penalty-miss', fixture, {
    match: versus(fixture),
    minute: minuteOf(incident),
    player: person({ fixture, incident, player }),
    owners: `لكل اللي معاه ${shortName(incidentName({ incident, player }))}`,
    points: String(PEN_MISS_POINTS),
  })
}

export const halfTimeCard = ({ fixture, homeScore, awayScore }) =>
  card('V2_HALF_TIME', 'half-time', fixture, { ...teams(fixture), homeScore, awayScore })

export function lineupCard({ fixture, side, lineup, players }) {
  const club = fixture[side]
  const man = ({ name }, isKeeper, inLine) => ({
    name: cardName(findPlayer(players, { club, name })?.name ?? name, { maxChars: PITCH_NAME[inLine] }),
    isKeeper,
  })
  return card('V2_LINEUP', 'lineup', fixture, {
    match: versus(fixture),
    club,
    clubName: clubName(fixture, club),
    color: fixture[`${side}Club`].color,
    formation: lineup.formation,
    time: kickoffTime(fixture.kickoffAt),
    // The source lists the keeper first; the pitch is drawn with the striker on top.
    lines: lineup.lines.map((line, i) => line.map((p) => man(p, i === 0, line.length))).reverse(),
  })
}

/* ── captions ── */

const incidentVars = ({ fixture, incident, player, homeScore, awayScore }) => {
  const club = clubName(fixture, clubCodeOf(fixture, incident))
  return { player: incidentName({ incident, player }), club, forClub: forClub(club), minute: minuteOf(incident), score: scoreLine(fixture, { homeScore, awayScore }) }
}

/** The minute picks the wording, so two in one match rarely read the same. */
const variantOf = (incident) => Number.parseInt(incident.minute, 10)

export const redCaption = (input) =>
  caption(input.incident.kind === 'secondYellow' ? 'liveSecondYellow' : 'liveRed', input.fixture, variantOf(input.incident), incidentVars(input))

export const penaltyMissCaption = (input) => caption('livePenaltyMiss', input.fixture, variantOf(input.incident), incidentVars(input))

export const incidentCancelledCaption = ({ fixture, ...score }) => caption('incidentCancelled', fixture, 0, { score: scoreLine(fixture, score) })

/** Matches that break together get different questions: their clubs' names pick the wording. */
export const halfTimeCaption = ({ fixture, homeScore, awayScore }) =>
  caption('halfTime', fixture, fixture.home.charCodeAt(0), { score: scoreLine(fixture, { homeScore, awayScore }) })

export const lineupCaption = ({ fixture, side }) =>
  caption('lineup', fixture, 0, {
    club: clubName(fixture, fixture[side]),
    opponent: clubName(fixture, fixture[side === 'home' ? 'away' : 'home']),
    time: inlineClock(kickoffTime(fixture.kickoffAt)),
  })
