import { test } from 'node:test'
import assert from 'node:assert/strict'
import { postReady } from '../live/ready-posts.mjs'
import { readyRoundPosts, roundPostsDue } from '../live/round-night.mjs'

const CLUBS = { ENP: 'إنبي', NBE: 'البنك', PYR: 'بيراميدز', ZAM: 'الزمالك', AHL: 'الأهلي', ITT: 'الاتحاد', ZED: 'زد', SMC: 'سموحة', MOD: 'مودرن', MAS: 'المصري' }
const fx = (home, away, kickoffAt, status = 'FINISHED') => ({ id: `${home}-${away}`, gw: 13, home, away, kickoffAt, status, homeClub: { id: home, short: CLUBS[home] }, awayClub: { id: away, short: CLUBS[away] } })
/** Round 13: Sunday 27, Monday 28 and Tuesday 29 December, the last kickoff of each night at 8:00 PM Cairo. */
const ROUND = [
  fx('ENP', 'NBE', '2026-12-27T15:00:00Z'), fx('PYR', 'ZAM', '2026-12-27T18:00:00Z'),
  fx('AHL', 'ITT', '2026-12-28T18:00:00Z'),
  fx('ZED', 'SMC', '2026-12-29T18:00:00Z'), fx('MOD', 'MAS', '2026-12-29T18:00:00Z'),
]
const playedBy = (iso) => ROUND.map((f) => (f.kickoffAt < iso ? f : { ...f, status: 'SCHEDULED' }))
const at = (iso) => Date.parse(iso)
const kinds = (fixtures, now, { ledger = [], scheduled = [] } = {}) => roundPostsDue({ fixtures, ledger, scheduled, now: at(now) }).map((p) => p.kind)
/** The evening's results card, handed to Facebook for 10:25 PM. */
const RESULTS = [{ id: 'gw13-d5-results-fb-feed', state: 'scheduled', scheduledFor: '2026-12-29T20:25:00Z' }]
const WINNER_UP = { id: 'gw13-round-winner-fb-feed', state: 'published', ts: '2026-12-29T21:23:00Z' }

/* ── when ── */

test('the ranking goes out at 10:50 PM on a match night, once the points are in', () => {
  const sunday = playedBy('2026-12-28')
  assert.deepEqual(kinds(sunday, '2026-12-27T20:49:00Z'), [])
  assert.deepEqual(kinds(sunday, '2026-12-27T20:50:00Z'), ['roundRanking'])
})

test('no ranking while one of the night’s matches is still being played', () => {
  const late = playedBy('2026-12-27T16:00:00Z')
  assert.deepEqual(kinds(late, '2026-12-27T21:00:00Z'), [])
})

test('a night is ranked once, and the next night has a ranking of its own', () => {
  const id = roundPostsDue({ fixtures: playedBy('2026-12-28'), ledger: [], scheduled: [], now: at('2026-12-27T20:50:00Z') })[0].id
  assert.deepEqual(kinds(playedBy('2026-12-28'), '2026-12-27T21:00:00Z', { ledger: [{ id, state: 'published' }] }), [])
  assert.deepEqual(kinds(playedBy('2026-12-29'), '2026-12-28T20:50:00Z', { ledger: [{ id, state: 'published' }] }), ['roundRanking'])
})

// The Mac looks at the stats for the last time 3h10 after kickoff, and a change it finds scores the round again.
test('the last night names the winner, after the last look at the stats', () => {
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:15:00Z', { scheduled: RESULTS }), [])
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:16:00Z', { scheduled: RESULTS }), ['winner'])
})

// The last results card says «بعد شوية نعرف مين كسب التيشيرت», so the answer may not come before it.
test('the winner waits for the results card, but not for ever', () => {
  const late = [{ ...RESULTS[0], scheduledFor: '2026-12-29T21:30:00Z' }]
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:20:00Z', { scheduled: late }), [])
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:30:00Z', { scheduled: late }), ['winner'])
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:34:00Z'), [])
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:35:00Z'), ['winner'])
})

test('a last night of one match has no results card to wait for', () => {
  const single = ROUND.filter((f) => f.home !== 'ZED')
  assert.deepEqual(kinds(single, '2026-12-29T21:20:00Z'), ['winner'])
})

test('the top three follow the winner by fifteen minutes', () => {
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:37:00Z', { scheduled: RESULTS, ledger: [WINNER_UP] }), [])
  assert.deepEqual(kinds(ROUND, '2026-12-29T21:38:00Z', { scheduled: RESULTS, ledger: [WINNER_UP] }), ['podium'])
})

// A round that settles five hours after its last kickoff does so at 1:00 AM, and people are still up for the winner.
test('from 2:00 AM the night is over: noon has its own winner post', () => {
  assert.deepEqual(kinds(ROUND, '2026-12-29T23:59:00Z'), ['winner'])
  assert.deepEqual(kinds(ROUND, '2026-12-30T00:00:00Z'), [])
  assert.deepEqual(kinds(ROUND, '2026-12-30T10:00:00Z'), [])
})

test('a postponed match holds nothing up', () => {
  const off = [...ROUND, fx('AHL', 'ENP', '2026-12-29T19:00:00Z', 'POSTPONED')]
  assert.deepEqual(kinds(off, '2026-12-29T21:20:00Z', { scheduled: RESULTS }), ['winner'])
})

/* ── what ── */

const xi = ['GK', ...Array(4).fill('DEF'), ...Array(4).fill('MID'), ...Array(2).fill('FWD')].map((pos, i) => ({ playerId: i, name: `لاعب ${i}`, club: 'AHL', pos, points: 5, isCaptain: i === 9 }))
const BOARD = [['Eslam', 'AHL', 96], ['Mariam', 'ZAM', 92], ['Nabil', 'AHL', 89], ['Dida', 'ZAM', 87], ['Aliyen', 'PYR', 86], ['Omar', null, 80]].map(([name, club, gwPts], i) => ({ rank: i + 1, name, teamName: `فريق ${name}`, favoriteClubId: club, gwPts }))
const notYet = () => Object.assign(new Error('GAMEWEEK_NOT_SETTLED'), { code: 'GAMEWEEK_NOT_SETTLED' })
function api({ settled = true, bonus = 3, board = BOARD } = {}) {
  return async (path) => {
    if (path.startsWith('/clubs')) return Object.entries(CLUBS).map(([id, short]) => ({ id, short }))
    if (path.startsWith('/fixtures/')) return { players: [{ id: 1, bonus }] }
    if (path.includes('/standings')) { if (!board) throw notYet(); return { data: board } }
    if (!settled) throw notYet()
    if (path.includes('/top-players')) return [{ playerId: 1 }]
    if (path.includes('/shirt-winner')) return { gw: 13, name: 'Mariam', teamName: 'فريق Mariam', gwPts: 92, xi }
    throw new Error(`unexpected ${path}`)
  }
}
const ready = (now, { read = api(), ledger = [], scheduled = RESULTS, fixtures = ROUND, log = () => {} } = {}) => readyRoundPosts({ fixtures, ledger, scheduled, now: at(now), read, log })

test('the ranking card has the five who lead, and its caption says it can change', async () => {
  const [post] = await ready('2026-12-27T20:50:00Z', { fixtures: playedBy('2026-12-28') })
  assert.equal(post.source.card, 'V2_ROUND_RANKING')
  assert.deepEqual(post.source.data.rows.map((r) => [r.rank, r.name, r.points, r.club]), [[1, 'Eslam', 96, 'AHL'], [2, 'Mariam', 92, 'ZAM'], [3, 'Nabil', 89, 'AHL'], [4, 'Dida', 87, 'ZAM'], [5, 'Aliyen', 86, 'PYR']])
  assert.match(post.caption, /الترتيب ممكن يتغير/)
})

test('the ranking waits until every match of the night has its bonus', async () => {
  assert.deepEqual(await ready('2026-12-27T20:50:00Z', { fixtures: playedBy('2026-12-28'), read: api({ bonus: 0 }) }), [])
})

test('no board, no ranking', async () => {
  assert.deepEqual(await ready('2026-12-27T20:50:00Z', { fixtures: playedBy('2026-12-28'), read: api({ board: null }) }), [])
})

test('nobody is named before the round is settled', async () => {
  assert.deepEqual(await ready('2026-12-29T21:20:00Z', { read: api({ settled: false }) }), [])
})

test('the winner is the one who played no chip, with the shirt of his own club, and the caption names him', async () => {
  const [post] = await ready('2026-12-29T21:20:00Z')
  assert.equal(post.source.card, 'V2_WINNER')
  assert.deepEqual([post.source.data.name, post.source.data.club, post.source.data.clubName], ['Mariam', 'ZAM', 'الزمالك'])
  assert.match(post.caption, /ألف مبروك Mariam/)
})

test('the top three are the board’s first three', async () => {
  const [post] = await ready('2026-12-29T21:38:00Z', { ledger: [WINNER_UP] })
  assert.equal(post.source.card, 'V2_PODIUM')
  assert.deepEqual(post.source.data.spots.map((s) => [s.place, s.manager]), [[2, 'Mariam'], [1, 'Eslam'], [3, 'Nabil']])
})

/* ── sending ── */

test('a post goes out once and is recorded under its kind', async () => {
  const book = []; const sent = []
  const deps = {
    ledger: { read: () => book, append: (r) => { book.push(r); return r }, save: async () => {} },
    render: async () => Buffer.from('jpg'), publish: async (p) => { sent.push(p); return { postId: 'p1', remoteId: 'r1' } },
    players: [], clock: { now: () => at('2026-12-29T21:20:00Z') }, log: () => {}, notify: async () => {},
  }
  await postReady({ posts: await ready('2026-12-29T21:20:00Z'), deps })
  assert.equal(sent.length, 1)
  assert.deepEqual(book.map((r) => [r.id, r.state, r.kind]), [['gw13-round-winner-fb-feed', 'claimed', 'winner'], ['gw13-round-winner-fb-feed', 'published', 'winner']])
  assert.deepEqual(await ready('2026-12-29T21:21:00Z', { ledger: book }), [])
})
