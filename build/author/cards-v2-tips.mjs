/**
 * v2 "before the deadline" cards for the off-day slate: price moves, injuries, differentials, most
 * selected, best picks, fixture difficulty and the season leaders. Approved on the 2026-12-16 canvas.
 *
 * Every builder takes plain data and returns `{card, engine:'v2', slug, data}`. Each one refuses
 * what it cannot draw honestly (an empty list, a missing number), because no post beats a card with
 * a hole in it. The refusal message is what the run's skip list prints.
 */

import { cairoDate, cairoDay, gameweekLabel } from './labels.mjs'
import { cardName } from './names.mjs'

export const POSITION = { GK: 'حارس', DEF: 'دفاع', MID: 'وسط', FWD: 'هجوم' }
const POSITIONS = ['GK', 'DEF', 'MID', 'FWD']

/** Ownership below this is a differential. */
export const DIFFERENTIAL_MAX_SEL = 10
const DIFFERENTIALS_PER_CARD = 3
const MOST_SELECTED_ROWS = 5
const INJURY_ROWS = 4
const LEADER_ROWS = 6
const LEADER_PHOTOS = 3

const one = (n) => Number(n).toFixed(1)
const signed = (n) => (n > 0 ? `+${one(n)}` : `−${one(Math.abs(n))}`)

/** The player fields every card draws from, in one shape. */
export function playerView(p, { maxChars = 18 } = {}) {
  return {
    name: cardName(p.name, { maxChars }),
    club: p.club,
    clubName: p.clubShort ?? p.club,
    pos: POSITION[p.pos] ?? p.pos,
    price: one(p.price ?? 0),
    photo: p.photoUrl ?? null,
  }
}

function need(list, what) {
  if (!Array.isArray(list) || list.length === 0) throw new Error(`no ${what} to draw`)
  return list
}

const card = (key, slug, data) => ({ card: key, engine: 'v2', slug, data })
const before = (gameweek) => `قبل ${gameweekLabel(gameweek)}`

/** «للجولة 12»: the preposition merges with the article, so «لـالجولة» never reaches a card. */
export const forRound = (gameweek) => {
  const label = gameweekLabel(gameweek)
  return label.startsWith('ال') ? `ل${label.slice(1)}` : `لـ${label}`
}

/** The day's biggest riser and biggest faller. One side alone is still a card. */
export function priceDayV2Card({ date, changes, label = null }) {
  need(changes, 'price moves today')
  const risers = changes.filter((c) => c.change > 0).sort((a, b) => b.change - a.change)
  const fallers = changes.filter((c) => c.change < 0).sort((a, b) => a.change - b.change)
  const side = (c) => (c ? { ...playerView(c), price: one(c.price), change: signed(c.change) } : null)
  return card('V2_PRICE_DAY', 'prices', {
    label: label ?? `${cairoDay(`${date}T10:00:00Z`)} ${cairoDate(`${date}T10:00:00Z`)}`,
    riser: side(risers[0]),
    faller: side(fallers[0]),
  })
}

const STATUS = new Set(['INJURED', 'SUSPENDED', 'DOUBTFUL'])

/** Who is out or in doubt, the most-owned first: those are the ones managers have to act on. */
export function injuriesV2Card({ gameweek, players }) {
  const out = need(players, 'players')
    .filter((p) => STATUS.has(p.newsStatus))
    .sort((a, b) => b.sel - a.sel || a.id - b.id)
    .slice(0, INJURY_ROWS)
  need(out, 'injured, suspended or doubtful players')
  return card('V2_INJURIES', 'injuries', {
    label: before(gameweek),
    forRound: forRound(gameweek),
    rows: out.map((p) => ({ ...playerView(p), status: p.newsStatus })),
  })
}

/**
 * Low-owned players in form. `page` walks down the list so the second differentials post of a gap
 * shows the next three rather than repeating the first.
 */
export function differentialsV2Card({ gameweek, players, page = 0 }) {
  const pool = need(players, 'players')
    .filter((p) => p.sel < DIFFERENTIAL_MAX_SEL && p.form > 0)
    .sort((a, b) => b.form - a.form || a.id - b.id)
  const picks = pool.slice(page * DIFFERENTIALS_PER_CARD, (page + 1) * DIFFERENTIALS_PER_CARD)
  if (picks.length < DIFFERENTIALS_PER_CARD) throw new Error(`only ${picks.length} differentials left on page ${page + 1}`)
  const ceiling = Math.ceil(Math.max(...picks.map((p) => p.sel)) + 0.01)
  return card('V2_DIFFERENTIALS', 'differentials', {
    label: gameweekLabel(gameweek),
    ceiling: `${ceiling}%`,
    rows: picks.map((p) => ({ ...playerView(p, { maxChars: 12 }), sel: `${one(p.sel)}%`, form: one(p.form) })),
  })
}

export function mostSelectedV2Card({ gameweek, players }) {
  const top = [...need(players, 'players')].sort((a, b) => b.sel - a.sel || a.id - b.id).slice(0, MOST_SELECTED_ROWS)
  return card('V2_MOST_SELECTED', 'most-selected', {
    label: gameweekLabel(gameweek),
    rows: top.map((p) => ({ ...playerView(p), sel: one(p.sel), share: p.sel })),
  })
}

/** The best in form per position. `rank` 1 is the runner-up, for a second post in a long gap. */
/** Down to the third best: past that the card stops being a list of the best picks. */
const BEST_PICK_RANKS = 3

export function bestPicksV2Card({ gameweek, players, rank = 0 }) {
  need(players, 'players')
  if (rank >= BEST_PICK_RANKS) throw new Error(`best picks stop at rank ${BEST_PICK_RANKS}`)
  const picks = POSITIONS.map((pos) => {
    const best = players
      .filter((p) => p.pos === pos && p.form > 0)
      .sort((a, b) => b.form - a.form || b.total - a.total || a.id - b.id)[rank]
    if (!best) throw new Error(`no ${pos} in form at rank ${rank + 1}`)
    return { ...playerView(best, { maxChars: 14 }), form: one(best.form) }
  })
  return card('V2_BEST_PICKS', 'best-picks', { label: gameweekLabel(gameweek), gameweek: gameweekLabel(gameweek), picks })
}

const DIFFICULTY = /^[1-5]$/

/** Each side's fixture difficulty for the coming round, 1 easy to 5 hard. */
export function difficultyV2Card({ gameweek, fixtures }) {
  const rows = need(fixtures, 'fixtures').filter((f) => f.status !== 'POSTPONED')
  if (rows.length > 10) throw new Error(`${rows.length} fixtures is more than one card holds (10)`)
  const missing = rows.filter((f) => !DIFFICULTY.test(String(f.difficultyHome)) || !DIFFICULTY.test(String(f.difficultyAway)))
  if (missing.length) throw new Error(`${missing.length} fixtures have no difficulty rating`)
  return card('V2_DIFFICULTY', 'difficulty', {
    label: gameweekLabel(gameweek),
    rows: rows.map((f) => ({
      home: f.home,
      homeName: f.homeClub?.short ?? f.home,
      homeDifficulty: Number(f.difficultyHome),
      away: f.away,
      awayName: f.awayClub?.short ?? f.away,
      awayDifficulty: Number(f.difficultyAway),
    })),
  })
}

/** The season leaders in one stat. The approved design is the assists card; the rest reuse it. */
export const LEADER_STATS = {
  assists: { title: 'ملوك الأسيست', tag: 'الأسيست', unit: 'أسيست', tone: 'cyan' },
  goals: { title: 'ملوك الأهداف', tag: 'الأهداف', unit: 'هدف', tone: 'gold' },
  cleanSheets: { title: 'ملوك الشباك النضيفة', tag: 'شباك نضيفة', unit: 'شباك نضيفة', tone: 'green' },
  // No bonus card: «البونص» is retired vocabulary (copy-rules.json), and «النقاط الإضافية» does not
  // fit a card title.
}

export function leadersV2Card({ stat, roundsPlayed, seasonStats, players = [] }) {
  const meta = LEADER_STATS[stat]
  if (!meta) throw new Error(`no leaders card for "${stat}"`)
  const top = need(seasonStats, 'season stats')
    .filter((s) => s[stat] > 0)
    .sort((a, b) => b[stat] - a[stat] || b.points - a.points || a.playerId - b.playerId)
    .slice(0, LEADER_ROWS)
  need(top, `players with ${stat}`)
  const photoById = new Map(players.map((p) => [p.id, p.photoUrl]))
  return card('V2_LEADERS', `leaders-${stat}`, {
    ...meta,
    label: `بعد ${roundsPlayed}`,
    photos: top.slice(0, LEADER_PHOTOS).map((s) => ({ name: cardName(s.name, { maxChars: 14 }), club: s.club, photo: photoById.get(s.playerId) ?? null })),
    rows: top.map((s) => ({
      name: cardName(s.name, { maxChars: 18 }),
      club: s.club,
      pos: POSITION[s.pos] ?? s.pos,
      value: s[stat],
      points: s.points,
    })),
  })
}
