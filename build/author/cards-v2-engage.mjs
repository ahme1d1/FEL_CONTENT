/**
 * v2 engagement and round-recap cards for the off-day slate: the quiz and its answer, the reaction
 * poll, a player comparison, the overall leaderboard, the round in numbers and the join-the-app
 * card. Approved on the 2026-12-16 canvas.
 *
 * Same contract as cards-v2-tips.mjs: plain data in, `{card, engine:'v2', slug, data}` out, and a
 * refusal rather than a card with a hole in it.
 */

import { cairoDate, cairoDay, gameweekLabel, inlineClock, kickoffTime, slotClock } from './labels.mjs'
import { cardName } from './names.mjs'
import { POSITION, playerView } from './cards-v2-tips.mjs'

const one = (n) => Number(n).toFixed(1)
const card = (key, slug, data) => ({ card: key, engine: 'v2', slug, data })

function need(list, what) {
  if (!Array.isArray(list) || list.length === 0) throw new Error(`no ${what} to draw`)
  return list
}

/* ─────────────────────────── quiz ─────────────────────────── */

/** Enough season points that a fan could know the player. */
const QUIZ_MIN_POINTS = 30

/**
 * The quiz's player for one off day, chosen the same way on every pass.
 *
 * The question (18:00) and the answer (22:30) are two posts built from the same snapshot, so they
 * must pick the same man. The pool is ordered by id, not by anything that moves, and the choice
 * is a fixed step through it by gameweek and day: no randomness, so a re-run authors the same quiz.
 */
export function quizPick({ players, seasonStats, gameweek, ordinal, used = [] }) {
  const stats = new Map(need(seasonStats, 'season stats').map((s) => [s.playerId, s]))
  // Never a player an earlier round already asked about (quiz-history.mjs). Earlier rounds are
  // fixed while this one is authored, so the pool, and with it the pick, stays stable across passes.
  const asked = new Set(used)
  const pool = need(players, 'players')
    .filter((p) => p.total >= QUIZ_MIN_POINTS && stats.has(p.id) && !asked.has(p.id))
    .sort((a, b) => a.id - b.id)
  need(pool, `players with ${QUIZ_MIN_POINTS}+ points`)
  // Stride 1 through the id-ordered pool: every day of a break gets a different player until the
  // pool runs out, which a break never reaches (100+ players qualify).
  if (ordinal > pool.length) throw new Error('every quiz player has been used in this break')
  const player = pool[(gameweek * 37 + ordinal) % pool.length]
  return { player, stats: stats.get(player.id) }
}

const clues = ({ player, stats }) => [
  `${POSITION[player.pos] ?? player.pos} وسعره ${one(player.price)}`,
  `نقطه في الفانتازي الموسم ده: ${player.total}`,
  // A keeper's goals and assists are nearly always nothing, which is no clue at all.
  player.pos === 'GK' ? `شباكه النضيفة: ${stats.cleanSheets}` : `أهدافه: ${stats.goals} · أسيستاته: ${stats.assists}`,
  `بيلعب في ${player.clubShort ?? player.club}`,
]

/** The off-day slot the answer goes out in (calendar.json `days.offDay`), printed on the quiz card. */
export const QUIZ_ANSWER_SLOT = '22:30'

export function quizV2Card(input) {
  const pick = quizPick(input)
  // `playerId` is not drawn; it is what quiz-history.mjs reads back to keep the season free of repeats.
  return card('V2_QUIZ', 'quiz', {
    playerId: pick.player.id,
    answerAt: inlineClock(slotClock(QUIZ_ANSWER_SLOT)),
    clues: clues(pick).map((text, i) => ({ n: i + 1, text })),
  })
}

export function quizAnswerV2Card(input) {
  const pick = quizPick(input)
  return card('V2_QUIZ_ANSWER', 'quiz-answer', {
    playerId: pick.player.id,
    ...playerView(pick.player, { maxChars: 16 }),
    clues: clues(pick).map((text, i) => ({ n: i + 1, text })),
  })
}

/* ─────────────────────────── poll ─────────────────────────── */

/** A two-club question the league table answers. `best` picks the two clubs, `stat` their number. */
const POLL_TOPICS = [
  { title: 'أقوى هجوم\nفي الدوري؟', stat: 'gf', unit: 'هدف', note: 'أهداف الدوري', best: (a, b) => b.gf - a.gf },
  { title: 'مين ياخد\nالدوري؟', stat: 'pts', unit: 'نقطة', note: 'نقط الدوري', best: (a, b) => b.pts - a.pts },
  { title: 'أقوى دفاع\nفي الدوري؟', stat: 'ga', unit: 'هدف عليه', note: 'الأهداف اللي دخلت مرماهم', best: (a, b) => a.ga - b.ga },
]

/** The poll's question for its `turn`-th run in a break. Each question is asked once, never again. */
export function pollTopicFor(turn) {
  const topic = POLL_TOPICS[turn]
  if (!topic) throw new Error(`all ${POLL_TOPICS.length} poll questions have been asked in this break`)
  return topic
}

export function pollV2Card({ standings, turn, roundsPlayed }) {
  const topic = pollTopicFor(turn)
  const [a, b] = [...need(standings, 'league table')].sort((x, y) => topic.best(x, y) || x.club.localeCompare(y.club))
  if (!b) throw new Error('the poll needs two clubs')
  const side = (row) => ({ club: row.club, name: row.clubShort ?? row.club, value: row[topic.stat] })
  return card('V2_POLL', 'poll', {
    title: topic.title,
    unit: topic.unit,
    note: `${topic.note} بعد ${roundsPlayed}`,
    like: side(a),
    love: side(b),
  })
}

/* ─────────────────────────── comparison ─────────────────────────── */

/** The next opponent of a club in the coming round, as «أبو قير» or «—». */
function opponent(club, fixtures) {
  const f = (fixtures ?? []).find((x) => x.home === club || x.away === club)
  if (!f) return '—'
  return f.home === club ? (f.awayClub?.short ?? f.away) : (f.homeClub?.short ?? f.home)
}

/**
 * Two in-form players from different clubs, side by side. `pair` steps down the form table so
 * each comparison in a gap is a new one.
 */
export function compareV2Card({ gameweek, players, fixtures, pair = 0 }) {
  const inForm = need(players, 'players').filter((p) => p.form > 0).sort((a, b) => b.form - a.form || a.id - b.id)
  const a = inForm[pair * 2]
  const b = inForm.slice(pair * 2 + 1).find((p) => p.club !== a?.club)
  if (!a || !b) throw new Error(`no in-form pair left at ${pair + 1}`)
  const better = (x, y) => (x > y ? 'a' : y > x ? 'b' : '')
  return card('V2_COMPARE', 'compare', {
    label: `قبل ${gameweekLabel(gameweek)}`,
    a: playerView(a, { maxChars: 14 }),
    b: playerView(b, { maxChars: 14 }),
    rows: [
      { label: 'السعر', a: one(a.price), b: one(b.price), win: '' },
      { label: 'متوسط النقط', a: one(a.form), b: one(b.form), win: better(a.form, b.form) },
      { label: 'نقاط الموسم', a: String(a.total), b: String(b.total), win: better(a.total, b.total) },
      { label: 'في فرق المدربين', a: `${one(a.sel)}%`, b: `${one(b.sel)}%`, win: '' },
      { label: 'الماتش الجاي', a: opponent(a.club, fixtures), b: opponent(b.club, fixtures), win: '' },
    ],
  })
}

/* ─────────────────────────── leaderboard & round ─────────────────────────── */

const BOARD_ROWS = 5

/** The overall standings after the last finished round. */
export function leaderboardV2Card({ rows, roundsPlayed }) {
  const top = need(rows, 'leaderboard rows').slice(0, BOARD_ROWS)
  return card('V2_LEADERBOARD', 'leaderboard', {
    label: `لحد ${roundsPlayed}`,
    rows: top.map((r) => ({
      rank: r.rank,
      team: r.teamName || r.name,
      manager: r.name,
      points: r.totalPts,
      movement: Number(r.movement ?? 0),
    })),
  })
}

/** The round just played, in four numbers the fixtures and the board can stand behind. */
export function roundNumbersV2Card({ gameweek, fixtures, topPlayer, topManager }) {
  const played = need(fixtures, 'fixtures of the round').filter((f) => f.status !== 'POSTPONED')
  if (played.some((f) => f.status !== 'FINISHED' || f.homeScore == null || f.awayScore == null)) {
    throw new Error('the round is not finished')
  }
  if (!topPlayer) throw new Error('no top player for the round')
  if (!topManager) throw new Error('no top manager for the round')
  const goals = played.reduce((sum, f) => sum + f.homeScore + f.awayScore, 0)
  const cleanSheets = played.reduce((sum, f) => sum + (f.homeScore === 0) + (f.awayScore === 0), 0)
  return card('V2_ROUND_NUMBERS', 'round-numbers', {
    label: gameweekLabel(gameweek),
    tiles: [
      { label: 'ماتش', value: played.length, tone: '' },
      { label: 'هدف', value: goals, tone: 'gold' },
      { label: 'شباك نضيفة', value: cleanSheets, tone: '' },
      { label: 'أعلى سكور مدرب', value: topManager.gwPts, tone: 'cyan' },
    ],
    topPlayer: { name: cardName(topPlayer.name, { maxChars: 18 }), club: topPlayer.club, points: topPlayer.points },
  })
}

/** The standing invitation. Static: it says what the game is, not what happened. */
export function joinAppV2Card() {
  return card('V2_JOIN_APP', 'join-app', {})
}

/* ─────────────────────────── predict & golden match ─────────────────────────── */

/** «الخميس 24 ديسمبر · 8:00 PM». */
export const kickoffLine = (iso) => `${cairoDay(iso)} ${cairoDate(iso)} · ${inlineClock(kickoffTime(iso))}`

const upcoming = (fixtures) =>
  need(fixtures, 'fixtures')
    .filter((f) => f.status === 'SCHEDULED' && f.kickoffAt)
    .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt) || a.home.localeCompare(b.home))

/**
 * One coming fixture to predict. `page` is the day's place in the break, so each day asks about a
 * different match, and the card stops once every fixture has had its day.
 *
 * Copy note: the approved design's tag read «توقع واكسب». There is no prediction prize, so the
 * card never promises one.
 */
export function predictV2Card({ gameweek, fixtures, page = 0 }) {
  const f = upcoming(fixtures)[page]
  if (!f) throw new Error(`no fixture left to predict on page ${page + 1}`)
  return card('V2_PREDICT', 'predict', {
    label: gameweekLabel(gameweek),
    home: { club: f.home, name: f.homeClub?.short ?? f.home },
    away: { club: f.away, name: f.awayClub?.short ?? f.away },
    when: kickoffLine(f.kickoffAt),
  })
}

const GOLDEN_ROWS = 3

/**
 * The three coming fixtures between the clubs highest in the table, to vote on. Copy note: the
 * design promised double points for predicting it; no such feature exists, so the card asks only
 * which match will be the round's best.
 */
export function goldenMatchV2Card({ gameweek, fixtures, standings }) {
  const pts = new Map(need(standings, 'league table').map((r) => [r.club, r.pts]))
  const weight = (f) => (pts.get(f.home) ?? 0) + (pts.get(f.away) ?? 0)
  const picks = [...upcoming(fixtures)].sort((a, b) => weight(b) - weight(a) || a.kickoffAt.localeCompare(b.kickoffAt)).slice(0, GOLDEN_ROWS)
  if (picks.length < GOLDEN_ROWS) throw new Error(`only ${picks.length} fixtures to vote on`)
  return card('V2_GOLDEN_MATCH', 'golden-match', {
    label: gameweekLabel(gameweek),
    rows: picks
      .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))
      .map((f, i) => ({
        n: i + 1,
        home: f.home,
        homeName: f.homeClub?.short ?? f.home,
        away: f.away,
        awayName: f.awayClub?.short ?? f.away,
        when: `${cairoDay(f.kickoffAt)} ${inlineClock(kickoffTime(f.kickoffAt))}`,
      })),
  })
}
