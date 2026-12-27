import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bestPicksV2Card,
  differentialsV2Card,
  difficultyV2Card,
  forRound,
  injuriesV2Card,
  leadersV2Card,
  mostSelectedV2Card,
  priceDayV2Card,
} from '../build/author/cards-v2-tips.mjs'
import {
  compareV2Card,
  goldenMatchV2Card,
  joinAppV2Card,
  predictV2Card,
  leaderboardV2Card,
  quizAnswerV2Card,
  quizPick,
  quizV2Card,
  marketV2Card,
  roundNumbersV2Card,
} from '../build/author/cards-v2-engage.mjs'
import { OFFDAY_BUILDERS } from '../build/author/offday-builders.mjs'
import { renderCardHtml, V2_CARDS } from '../build/cards-v2/templates/index.mjs'

const ctx = { crest: (code) => `crest:${code}`, photo: (url) => `photo:${url}`, appShot: (name) => `app:${name}`, cutout: () => null, full: () => null, shirt: () => null }
const render = (src) => renderCardHtml(src.card, src.data, ctx)

// The API's /players shape, as sources-offday.mjs hands it on.
let nextId = 1
const P = (over = {}) => ({
  id: nextId++,
  name: 'محمود ممدوح',
  club: 'MOD',
  clubShort: 'مودرن',
  pos: 'FWD',
  price: 6.5,
  form: 5,
  total: 40,
  sel: 20,
  newsStatus: 'AVAILABLE',
  photoUrl: null,
  ...over,
})
const MARKET = [
  P({ id: 101, pos: 'GK', form: 5, sel: 30 }),
  P({ id: 102, pos: 'DEF', form: 6.4, sel: 1.9, club: 'ENP', clubShort: 'إنبي' }),
  P({ id: 103, pos: 'MID', form: 7, sel: 76.5, club: 'PYR' }),
  P({ id: 104, pos: 'FWD', form: 7.6, sel: 58.8, photoUrl: 'https://x/104.jpg' }),
  P({ id: 105, pos: 'DEF', form: 5.8, sel: 0.1, club: 'WDY' }),
  P({ id: 106, pos: 'DEF', form: 5.4, sel: 1.8, club: 'GHZ' }),
  P({ id: 107, pos: 'MID', form: 0, sel: 2, newsStatus: 'INJURED' }),
  P({ id: 108, pos: 'FWD', form: 4, sel: 9, newsStatus: 'SUSPENDED', club: 'AHL' }),
]
const STATS = MARKET.map((p) => ({ playerId: p.id, name: p.name, club: p.club, pos: p.pos, points: p.total, goals: p.id % 5, assists: p.id % 3, cleanSheets: p.pos === 'DEF' ? 4 : 0, bonus: 1 }))

/* ── every builder's card has a template, and every template renders ── */

test('every card key a builder emits has a template', () => {
  const keys = new Set(Object.keys(V2_CARDS))
  const emitted = [
    priceDayV2Card({ date: '2026-12-17', changes: [{ ...MARKET[0], change: 0.1 }] }),
    injuriesV2Card({ gameweek: 12, players: MARKET }),
    differentialsV2Card({ gameweek: 12, players: MARKET }),
    mostSelectedV2Card({ gameweek: 12, players: MARKET }),
    joinAppV2Card(),
  ]
  for (const src of emitted) assert.ok(keys.has(src.card), src.card)
})

/* ── tips ── */

test('a price day shows the biggest riser and faller, and one side alone is still a card', () => {
  const both = priceDayV2Card({
    date: '2026-12-17',
    changes: [
      { ...MARKET[0], change: 0.1, price: 10.6 },
      { ...MARKET[1], change: 0.2, price: 5.2 },
      { ...MARKET[2], change: -0.1, price: 8 },
    ],
  })
  assert.equal(both.data.riser.change, '+0.2')
  assert.equal(both.data.faller.change, '−0.1')
  assert.equal(both.data.label, 'الخميس 17 ديسمبر')
  const upOnly = priceDayV2Card({ date: '2026-12-17', changes: [{ ...MARKET[0], change: 0.1 }] })
  assert.equal(upOnly.data.faller, null)
  assert.doesNotMatch(render(upOnly), /سعره نزل/)
})

test('a day with no price moves is no card', () => {
  assert.throws(() => priceDayV2Card({ date: '2026-12-17', changes: null }), /price moves/)
})

test('injuries list who is out, most-owned first, and say for which round', () => {
  const src = injuriesV2Card({ gameweek: 12, players: MARKET })
  assert.deepEqual(src.data.rows.map((r) => r.status), ['SUSPENDED', 'INJURED'])
  assert.equal(src.data.forRound, 'للجولة 12')
  assert.match(render(src), /موقوف/)
})

test('no injuries is no card', () => {
  assert.throws(() => injuriesV2Card({ gameweek: 12, players: [MARKET[0]] }), /injured/)
})

test('«لـ» merges with the article rather than printing «لـالجولة»', () => {
  assert.equal(forRound(3), 'للجولة التالتة')
})

test('differentials are low-owned players in form, and page two is the next three', () => {
  const first = differentialsV2Card({ gameweek: 12, players: MARKET })
  assert.deepEqual(first.data.rows.map((r) => r.sel), ['1.9%', '0.1%', '1.8%'])
  assert.equal(first.data.ceiling, '2%')
  assert.throws(() => differentialsV2Card({ gameweek: 12, players: MARKET, page: 1 }), /differentials/)
})

test('most selected is ordered by ownership with a bar per player', () => {
  const src = mostSelectedV2Card({ gameweek: 12, players: MARKET })
  assert.equal(src.data.rows[0].sel, '76.5')
  assert.equal(src.data.rows.length, 5)
  assert.match(render(src), /width:76.5%/)
})

test('best picks are the top form in each of the four positions', () => {
  const src = bestPicksV2Card({ gameweek: 12, players: MARKET })
  assert.deepEqual(src.data.picks.map((p) => p.pos), ['حارس', 'دفاع', 'وسط', 'هجوم'])
  assert.equal(src.data.picks[1].form, '6.4')
})

test('a position with nobody in form at that rank refuses the card', () => {
  assert.throws(() => bestPicksV2Card({ gameweek: 12, players: MARKET, rank: 1 }), /GK in form at rank 2/)
})

const fx = (home, away, dh, da) => ({ home, away, homeClub: { short: home }, awayClub: { short: away }, difficultyHome: dh, difficultyAway: da, status: 'SCHEDULED' })

test('fixture difficulty carries both sides’ rating and refuses a missing one', () => {
  const src = difficultyV2Card({ gameweek: 12, fixtures: [fx('SMC', 'PYR', 5, 2)] })
  assert.deepEqual(src.data.rows[0], { home: 'SMC', homeName: 'SMC', homeDifficulty: 5, away: 'PYR', awayName: 'PYR', awayDifficulty: 2 })
  assert.throws(() => difficultyV2Card({ gameweek: 12, fixtures: [fx('SMC', 'PYR', null, 2)] }), /difficulty/)
})

test('leaders rank one stat, take three photos, and know every stat they are asked for', () => {
  const src = leadersV2Card({ stat: 'cleanSheets', roundsPlayed: '11 جولة', seasonStats: STATS, players: MARKET })
  assert.equal(src.data.rows.length, 3, 'only the defenders kept a clean sheet')
  assert.equal(src.data.photos.length, 3)
  assert.equal(src.data.label, 'بعد 11 جولة')
  assert.throws(() => leadersV2Card({ stat: 'saves', seasonStats: STATS }), /saves/)
  assert.match(render(src), /ملوك الشباك النضيفة/)
})

/* ── engagement ── */

test('the quiz and its answer pick the same player from the same snapshot', () => {
  const input = { players: MARKET, seasonStats: STATS, gameweek: 12, ordinal: 2 }
  const reversed = { ...input, players: [...MARKET].reverse() }
  assert.equal(quizPick(input).player.id, quizPick(reversed).player.id, 'order of the list does not matter')
  const q = quizV2Card(input)
  const a = quizAnswerV2Card(input)
  assert.deepEqual(q.data.clues, a.data.clues)
  assert.doesNotMatch(render(q), new RegExp(quizPick(input).player.name), 'the question never names him')
})

test('consecutive off days ask about different players', () => {
  const ids = [1, 2, 3].map((ordinal) => quizPick({ players: MARKET, seasonStats: STATS, gameweek: 12, ordinal }).player.id)
  assert.equal(new Set(ids).size, 3)
})

const TABLE = [
  { club: 'PYR', clubShort: 'بيراميدز', gf: 25, ga: 8, pts: 26 },
  { club: 'AHL', clubShort: 'الأهلي', gf: 21, ga: 6, pts: 24 },
  { club: 'ZAM', clubShort: 'الزمالك', gf: 18, ga: 5, pts: 27 },
]

test('a comparison puts two in-form players from different clubs side by side', () => {
  const src = compareV2Card({ gameweek: 12, players: MARKET, fixtures: [fx('MOD', 'PTJ', 2, 2)] })
  assert.notEqual(src.data.a.club, src.data.b.club)
  assert.equal(src.data.rows.find((r) => r.label === 'الماتش الجاي').a, 'PTJ')
  assert.ok(render(src).includes(src.data.a.name) && render(src).includes(src.data.b.name))
})

const BOARD = [
  { rank: 1, name: 'Mohamed Samy', teamName: 'Smsm', totalPts: 598, movement: 2 },
  { rank: 2, name: 'Omar', teamName: 'Nile', totalPts: 590, movement: 0 },
  { rank: 3, name: 'Hana', teamName: 'Delta', totalPts: 581, movement: -1 },
]

test('the leaderboard keeps rank, team, manager and points', () => {
  const src = leaderboardV2Card({ rows: BOARD, roundsPlayed: '11 جولة' })
  assert.deepEqual(src.data.rows[0], { rank: 1, team: 'Smsm', manager: 'Mohamed Samy', points: 598, movement: 2 })
  for (const word of ['Smsm', 'Mohamed Samy', '598', 'Nile', 'Delta']) assert.ok(render(src).includes(word), word)
})

test('a board of fewer than three managers is refused: the card is steps for three', () => {
  assert.throws(() => leaderboardV2Card({ rows: BOARD.slice(0, 2), roundsPlayed: '11 جولة' }), /three managers/)
})

const done = (h, a) => ({ status: 'FINISHED', homeScore: h, awayScore: a })

test('the round in numbers adds up goals and clean sheets from the scores', () => {
  const src = roundNumbersV2Card({
    gameweek: 11,
    fixtures: [done(2, 0), done(1, 1), done(0, 0)],
    topPlayer: { name: 'أحمد ياسر ريان', club: 'NBE', points: 16 },
    topManager: { gwPts: 92 },
  })
  assert.deepEqual(src.data.tiles.map((t) => t.value), [3, 4, 3, 92])
})

test('the round in numbers waits for the round to finish', () => {
  assert.throws(
    () => roundNumbersV2Card({ gameweek: 11, fixtures: [done(2, 0), { status: 'LIVE' }], topPlayer: {}, topManager: {} }),
    /not finished/,
  )
})

/* ── the planner's adapters ── */

const WINDOW = { gameweek: 12, deadline: '2026-12-22T14:00:00Z' }

test('the leaderboard is refused once the round is under way', () => {
  const data = { leaderboard: BOARD }
  assert.ok(OFFDAY_BUILDERS.leaderboardV2({ window: WINDOW, day: { date: '2026-12-18', offOrdinal: 1 }, data }))
  assert.throws(() => OFFDAY_BUILDERS.leaderboardV2({ window: WINDOW, day: { date: '2026-12-23', offOrdinal: 1 }, data }), /under way/)
})

test('every off-day template renders without a placeholder left in it', () => {
  const data = {
    players: MARKET,
    seasonStats: STATS,
    standings: TABLE,
    fixtures: [...ROUND, { ...fx('MOD', 'PTJ', 2, 3), kickoffAt: '2026-12-24T15:00:00Z' }],
    market: { bought: MARKET.slice(0, 4).map((p) => ({ playerId: p.id })), sold: MARKET.slice(4, 8).map((p) => ({ playerId: p.id })) },
    priceChangesToday: [{ ...MARKET[0], change: 0.1 }],
    leaderboard: BOARD,
    topPlayers: [{ name: 'أحمد', club: 'NBE', points: 9 }],
    gwStandings: [{ gwPts: 80 }],
  }
  for (const [name, build] of Object.entries(OFFDAY_BUILDERS)) {
    // The round in numbers is about a round that is over; every other card here is about the coming one.
    const own = name === 'roundNumbersV2' ? { ...data, fixtures: [done(1, 0)] } : data
    const src = build({ window: WINDOW, day: { date: '2026-12-17', offOrdinal: 1 }, data: own })
    const html = render(src)
    assert.doesNotMatch(html, /undefined|NaN|\[object/, name)
  }
})

test('a keeper’s third quiz clue is his clean sheets, not two zeros', () => {
  const keeper = P({ id: 900, pos: 'GK', total: 51 })
  const pick = quizV2Card({ players: [keeper], seasonStats: [{ playerId: 900, points: 51, goals: 0, assists: 0, cleanSheets: 6 }], gameweek: 12, ordinal: 1 })
  assert.equal(pick.data.clues[2].text, 'شباكه النضيفة: 6')
})

test('a price card is dated by when its moves were read, not by its slot', () => {
  const data = { fetchedAt: '2026-12-17T10:00:00Z', priceChangesToday: [{ ...MARKET[0], change: 0.1 }] }
  const src = OFFDAY_BUILDERS.priceDayV2({ window: WINDOW, day: { date: '2026-12-18', offOrdinal: 1 }, data })
  assert.equal(src.data.label, 'الخميس 17 ديسمبر')
})

test('advice for the coming round is refused on a gap day inside the round', () => {
  const data = { players: MARKET, fixtures: [fx('MOD', 'PTJ', 2, 2)] }
  const inRound = { window: WINDOW, day: { date: '2026-12-23', offOrdinal: 1 }, data }
  for (const name of ['injuriesV2', 'differentialsV2', 'mostSelectedV2', 'bestPicksV2', 'difficultyV2', 'compareV2']) {
    assert.throws(() => OFFDAY_BUILDERS[name](inRound), /under way/, name)
  }
})

const coming = (home, away, kickoffAt) => ({ ...fx(home, away, 2, 2), kickoffAt })
const ROUND = [coming('CRA', 'AHL', '2026-12-24T18:00:00Z'), coming('ZAM', 'TLG', '2026-12-23T18:00:00Z'), coming('SMC', 'PYR', '2026-12-23T18:00:00Z'), coming('ABQ', 'WDY', '2026-12-22T15:00:00Z')]

test('each predict card asks about the next fixture in kickoff order, and never makes a prize claim', () => {
  const first = predictV2Card({ gameweek: 12, fixtures: ROUND, page: 0 })
  const second = predictV2Card({ gameweek: 12, fixtures: ROUND, page: 1 })
  assert.equal(first.data.home.club, 'ABQ')
  assert.notEqual(JSON.stringify(first.data), JSON.stringify(second.data))
  assert.equal(first.data.when, 'التلات 22 ديسمبر · \u200E5:00 PM\u200E')
  assert.doesNotMatch(render(first), /اكسب/)
  assert.throws(() => predictV2Card({ gameweek: 12, fixtures: ROUND, page: 4 }), /no fixture left/)
})

test('the golden match vote offers the three fixtures between the highest clubs, and promises no double points', () => {
  const table = [
    { club: 'PYR', pts: 33 }, { club: 'AHL', pts: 26 }, { club: 'ZAM', pts: 23 }, { club: 'CRA', pts: 20 },
    { club: 'SMC', pts: 12 }, { club: 'TLG', pts: 10 }, { club: 'ABQ', pts: 5 }, { club: 'WDY', pts: 4 },
  ]
  const src = goldenMatchV2Card({ gameweek: 12, fixtures: ROUND, standings: table })
  assert.deepEqual(src.data.rows.map((r) => r.home), ['SMC', 'ZAM', 'CRA'])
  assert.doesNotMatch(render(src), /دبل/)
})

test('the quiz never asks about a player an earlier round already used', async () => {
  const { usedQuizPlayers } = await import('../build/author/quiz-history.mjs')
  const input = { players: MARKET, seasonStats: STATS, gameweek: 13, ordinal: 1 }
  const first = quizPick(input).player.id
  const manifests = [
    { gameweek: 12, posts: [{ kind: 'quiz', source: { data: { playerId: first } } }, { kind: 'poll', source: { data: { playerId: 999 } } }] },
    { gameweek: 13, posts: [{ kind: 'quiz', source: { data: { playerId: 555 } } }] },
  ]
  const used = usedQuizPlayers(manifests, 13)
  assert.deepEqual(used, [first], 'only quiz posts of EARLIER rounds count')
  assert.notEqual(quizPick({ ...input, used }).player.id, first)
  assert.equal(quizV2Card({ ...input, used }).data.playerId, quizAnswerV2Card({ ...input, used }).data.playerId)
})

test('a season that has used every eligible player has no quiz rather than a repeat', () => {
  const ids = MARKET.filter((p) => p.total >= 30).map((p) => p.id)
  assert.throws(() => quizPick({ players: MARKET, seasonStats: STATS, gameweek: 12, ordinal: 1, used: ids }), /players with 30\+ points/)
})

/* ── bought and sold ── */

test('the market card has four men a side, in the API’s order, and no numbers', () => {
  const ids = (from) => MARKET.slice(from, from + 4).map((p) => ({ playerId: p.id }))
  const src = marketV2Card({ gameweek: 14, movers: { bought: [{ playerId: 99999 }, ...ids(0)], sold: ids(4) }, players: MARKET })
  assert.equal(src.data.label, 'قبل الجولة 14')
  assert.deepEqual([src.data.bought.length, src.data.sold.length], [4, 4], 'a man who is not in the list is passed over')
  assert.match(render(src), /اشتروا/)
  assert.throws(() => marketV2Card({ gameweek: 14, movers: { bought: ids(0).slice(1), sold: ids(4) }, players: MARKET }), /only 3 players bought/)
  assert.throws(() => marketV2Card({ gameweek: 14, movers: null, players: MARKET }), /only 0/)
})
