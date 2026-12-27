/**
 * v2 round posts: captain question, build-up, deadline, league table, shirt winner, podium,
 * player of the round, top players and team of the week. Approved on the 2026-12-16 canvas
 * (Captain, Deadline, Table, Winner, PlayerOfRound, TopPlayers, TeamOfWeek; Podium and BuildUp
 * approved the same evening).
 *
 * Same contract as the other v2 builders: plain data in, `{card, engine:'v2', slug, data}` out,
 * and a refusal rather than a card with a hole in it. The settlement and completeness checks stay
 * where they were, in plan.mjs's adapters, so a v2 card waits for exactly what its v1 card did.
 */

import { cairoDate, cairoDay, gameweekLabel, kickoffTime } from './labels.mjs'
import { cardName, shortName } from './names.mjs'
import { POSITION, playerView } from './cards-v2-tips.mjs'

const card = (key, slug, data) => ({ card: key, engine: 'v2', slug, data })

function need(list, what) {
  if (!Array.isArray(list) || list.length === 0) throw new Error(`no ${what} to draw`)
  return list
}

/** A player's position as a noun: «مهاجم», not the «هجوم» a list column uses. */
export const POSITION_NOUN = { GK: 'حارس', DEF: 'مدافع', MID: 'لاعب وسط', FWD: 'مهاجم' }

/* ─────────────────────────── before the deadline ─────────────────────────── */

const CAPTAIN_ROWS = 3

/** The next opponent of a club in the round, «ضد بتروجيت», or nothing when it has no fixture. */
function against(club, fixtures) {
  const f = (fixtures ?? []).find((x) => x.home === club || x.away === club)
  if (!f) return ''
  return `ضد ${f.home === club ? (f.awayClub?.short ?? f.away) : (f.homeClub?.short ?? f.home)}`
}

/** Three captain picks, best form first; the first carries the armband and the photo. */
export function questionV2Card({ gameweek, players, fixtures }) {
  const picks = need(players, 'captain candidates').slice(0, CAPTAIN_ROWS)
  if (picks.length < CAPTAIN_ROWS) throw new Error(`the captain card takes ${CAPTAIN_ROWS} players, got ${picks.length}`)
  return card('V2_CAPTAIN', 'question', {
    label: gameweekLabel(gameweek),
    rows: picks.map((p) => ({ ...playerView(p, { maxChars: 16 }), form: Number(p.form).toFixed(1), against: against(p.club, fixtures) })),
  })
}

const MAX_FIXTURES = 10

/** The round is coming: its deadline, its fixtures and the link. */
export function buildUpV2Card({ gameweek, deadline, fixtures }) {
  const rows = need(fixtures, 'fixtures').filter((f) => f.status !== 'POSTPONED')
  if (rows.length > MAX_FIXTURES) throw new Error(`${rows.length} fixtures is more than one card holds (${MAX_FIXTURES})`)
  return card('V2_BUILD_UP', 'buildup', {
    gameweek: gameweekLabel(gameweek),
    deadlineDay: `${cairoDay(deadline)} ${cairoDate(deadline)}`,
    deadlineTime: kickoffTime(deadline),
    fixtures: [...rows]
      .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))
      .map((f) => ({ home: f.home, homeName: f.homeClub?.short ?? f.home, away: f.away, awayName: f.awayClub?.short ?? f.away })),
  })
}

const HOUR_MS = 3_600_000
const RING_HOURS = 24

/**
 * The countdown: hours left from the moment the post goes out, and the deadline itself. The ring
 * fills by the share of a day left, so «فاضل ساعتين» is a thin arc and «فاضل 20 ساعة» nearly whole.
 */
export function deadlineV2Card({ gameweek, deadline, publishAt, untilDeadline }) {
  const hours = (Date.parse(deadline) - Date.parse(publishAt)) / HOUR_MS
  if (!(hours > 0)) throw new Error('the deadline has already passed at the slot')
  return card('V2_DEADLINE', 'deadline', {
    label: gameweekLabel(gameweek),
    title: `فاضل ${untilDeadline}`,
    share: Math.min(1, Math.floor(hours) / RING_HOURS),
    time: kickoffTime(deadline),
    day: `${cairoDay(deadline)} ${cairoDate(deadline)}`,
  })
}

const TABLE_ROWS = 8

/** The top of the league after the last completed round. */
export const leagueTableV2Card = ({ rows, roundsDone }) => tableCard(rows, `بعد ${gameweekLabel(roundsDone)}`)

/** The same table on the night of the matches that changed it. `date` is any instant of that day. */
export const leagueTableTonightV2Card = ({ rows, date }) => tableCard(rows, `بعد ماتشات ${cairoDay(date)}`)

function tableCard(rows, label) {
  const top = need(rows, 'league table').slice(0, TABLE_ROWS)
  const leader = top[0]
  return card('V2_TABLE', 'table', {
    label,
    title: `${leader.clubShort ?? leader.club} على القمة`,
    sub: `${leader.pts} نقطة بعد ${leader.p} ماتش`,
    rows: top.map((r, i) => {
      const gd = (r.gf ?? 0) - (r.ga ?? 0)
      return { rank: i + 1, club: r.club, name: r.clubShort ?? r.club, played: r.p, gd: gd > 0 ? `+${gd}` : String(gd), pts: r.pts }
    }),
  })
}

const RANKING_ROWS = 5

/** Who leads the round while it is still being played, each in the colours of the club he supports. */
export function roundRankingV2Card({ gameweek, rows }) {
  const top = need(rows, 'gameweek board').slice(0, RANKING_ROWS)
  if (top.length < RANKING_ROWS) throw new Error(`the ranking takes ${RANKING_ROWS} managers, got ${top.length}`)
  return card('V2_ROUND_RANKING', 'round-ranking', {
    label: gameweekLabel(gameweek),
    rows: top.map((r) => ({ rank: r.rank, name: r.name, team: r.teamName?.trim() ?? '', points: r.gwPts, club: r.favoriteClubId ?? null })),
  })
}

/* ─────────────────────────── settle day ─────────────────────────── */

/** Room for a name under a crest on the pitch, by how many share its line. */
const PITCH_NAME_MAX = { 1: 22, 2: 20, 3: 16, 4: 12, 5: 10 }

/**
 * An eleven as pitch lines, forwards first and the keeper last, in the shape it actually played.
 * v2 lays out any shape, so unlike the v1 cards there is no list of drawable formations.
 */
export function pitchLines(xi, { captainId = null, topId = null } = {}) {
  if (!Array.isArray(xi) || xi.length !== 11) throw new Error(`a pitch takes eleven players, got ${xi?.length ?? 0}`)
  return ['FWD', 'MID', 'DEF', 'GK'].map((pos) => {
    const line = xi.filter((p) => p.pos === pos)
    const max = PITCH_NAME_MAX[line.length] ?? 10
    return line.map((p) => ({
      name: p.name.length > max ? shortName(p.name) : cardName(p.name, { maxChars: max }),
      club: p.club,
      points: p.points,
      captain: captainId != null && p.playerId === captainId,
      top: topId != null && p.playerId === topId,
    }))
  })
}

export const formationOfXi = (xi) => ['DEF', 'MID', 'FWD'].map((pos) => xi.filter((p) => p.pos === pos).length).join('-')

/** The chip-free top scorer and the eleven he won with. */
/** `club` is the winner's own, whose shirt he wins, or null when the board does not say. */
export function winnerV2Card({ gameweek, winner, club = null }) {
  if (!winner?.name) throw new Error('no gameweek winner available yet')
  const captain = winner.xi?.find((p) => p.isCaptain)
  return card('V2_WINNER', 'winner', {
    label: gameweekLabel(gameweek),
    name: cardName(winner.name, { maxChars: 22 }),
    team: winner.teamName?.trim() ?? '',
    points: winner.gwPts,
    club: club?.id ?? null,
    clubName: club?.short ?? null,
    lines: pitchLines(winner.xi, { captainId: captain?.playerId ?? null }),
  })
}

/** The round's top three managers. Drawn second, first, third, right to left. */
export function podiumV2Card({ gameweek, rows }) {
  const top = need(rows, 'gameweek board').slice(0, 3)
  if (top.length < 3) throw new Error(`the podium takes 3 managers, got ${top.length}`)
  const spot = (r, place) => ({
    place,
    team: r.teamName?.trim() || r.name,
    manager: r.name,
    points: r.gwPts,
    club: r.favoriteClubId ?? null,
  })
  return card('V2_PODIUM', 'podium', {
    label: gameweekLabel(gameweek),
    spots: [spot(top[1], 2), spot(top[0], 1), spot(top[2], 3)],
  })
}

export function playerOfRoundV2Card({ gameweek, player }) {
  if (!player?.name) throw new Error('no gameweek points available yet')
  return card('V2_PLAYER_OF_ROUND', 'player', {
    label: gameweekLabel(gameweek),
    name: cardName(player.name, { maxChars: 16 }),
    pos: POSITION_NOUN[player.pos] ?? player.pos,
    club: player.club,
    clubName: player.clubShort ?? player.club,
    points: player.points,
    photo: player.photoUrl ?? null,
  })
}

const TOP_ROWS = 5

export function topPlayersV2Card({ gameweek, players }) {
  const top = need(players, 'gameweek points').slice(0, TOP_ROWS)
  return card('V2_TOP_PLAYERS', 'top-players', {
    label: gameweekLabel(gameweek),
    rows: top.map((p, i) => ({
      rank: i + 1,
      name: cardName(p.name, { maxChars: 18 }),
      club: p.club,
      meta: `${POSITION_NOUN[p.pos] ?? p.pos} · ${p.clubShort ?? p.club}`,
      points: p.points,
    })),
  })
}

/** The round's best eleven, as the API picked it. */
export function teamOfWeekV2Card({ gameweek, team }) {
  const players = team?.players
  if (!Array.isArray(players)) throw new Error('no gameweek team available yet')
  const top = [...players].sort((a, b) => b.points - a.points)[0]
  return card('V2_TEAM_OF_WEEK', 'team-of-week', {
    // The shape is isolated left-to-right: inside Arabic text the bidi algorithm reverses digit runs
    // joined by hyphens, and «5-2-3» printed as «3-2-5».
    label: `${gameweekLabel(gameweek)} · \u2066${team.formation ?? formationOfXi(players)}\u2069`,
    total: team.totalPoints ?? players.reduce((sum, p) => sum + p.points, 0),
    lines: pitchLines(players, { topId: top?.playerId ?? null }),
  })
}

export { POSITION }
