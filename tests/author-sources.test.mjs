import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apiReader, fetchGameweekData } from '../build/author/sources.mjs'

const envelope = (data) => ({ success: true, message: 'ok', data, error: null, code: 200 })
const ok = (data) => ({ ok: true, status: 200, json: async () => envelope(data) })
const fail = (status, error) => ({
  ok: false,
  status,
  json: async () => ({ success: false, message: error, data: null, error, code: status }),
})

const CLUBS = [
  { id: 'AHL', short: 'الأهلي' },
  { id: 'ZAM', short: 'الزمالك' },
]

function stubApi(overrides = {}) {
  const seen = []
  const routes = {
    '/clubs': ok(CLUBS),
    '/fixtures?gw=4': ok([{ home: 'AHL' }]),
    '/fixtures?gw=3': ok([{ home: 'ZAM' }]),
    '/standings': ok([{ club: 'AHL', p: 4, pts: 12 }]),
    '/fixtures': ok([{ home: 'ZAM', gw: 3 }, { home: 'AHL', gw: 4 }]),
    '/gameweeks/4/standings?limit=3': ok({ data: [{ name: 'مدير', gwPts: 80 }] }),
    '/gameweeks/4/top-players?limit=50': ok([{ playerId: 1, club: 'ZAM', points: 14 }]),
    // `top-players` carries no photoUrl, so the top scorer is looked up on his own for the
    // player-of-the-round card's photo hero. Site-absolute, exactly as the API answers.
    '/players/1': ok({ id: 1, name: 'إمام عاشور', photoUrl: '/api/v1/assets/players/1.jpg' }),
    // The settle-day pair. Both are settled fact and both 404 until the round is final.
    // `shirt-winner` is the chip-free top scorer — the prize card's subject. `/winner` (rank 1,
    // chips and all) is deliberately NOT stubbed: asking for it is the bug this pair replaced.
    '/gameweeks/4/shirt-winner': ok({ gw: 4, name: 'Mohamed Sadek', teamName: 'العالمي', gwPts: 80, xi: [] }),
    '/gameweeks/4/team-of-week?formations=3-4-3,3-5-2,4-3-3,4-4-2,4-5-1,5-2-3,5-3-2,5-4-1': ok({
      gw: 4,
      formation: '4-4-2',
      totalPoints: 128,
      players: [],
    }),
    '/players?sortBy=price&per_page=12': ok({
      data: [
        { id: 1, club: 'AHL', form: 2 },
        { id: 2, club: 'ZAM', form: 9 },
      ],
    }),
    '/players/price-changes?window=168h': ok({
      risers: [{ name: 'أ', club: 'AHL', price: 10.7, change: 0.2 }],
      fallers: [{ name: 'ب', club: 'ZAM', price: 7.4, change: -0.5 }],
    }),
    // The off-day slate's reads (sources-offday.mjs).
    '/players?per_page=1000': ok({
      data: [{ id: 7, name: 'حسام غانم', club: 'ZAM', pos: 'FWD', sel: 1.9, form: 6.2, photoUrl: '/api/v1/assets/players/7.jpg' }],
    }),
    '/players/season-stats': ok([{ playerId: 7, name: 'حسام غانم', club: 'ZAM', goals: 4, assists: 2 }]),
    '/leagues/global?per_page=5': ok({ data: [{ rank: 1, name: 'Mohamed Samy', teamName: 'Smsm', totalPts: 598 }] }),
    '/players/price-changes?window=24h': ok({ risers: [], fallers: [] }),
    '/gameweeks/3/top-players?limit=1': ok([{ playerId: 7, name: 'حسام غانم', points: 16 }]),
    '/gameweeks/3/standings?limit=1': ok({ data: [{ rank: 1, name: 'مدير', gwPts: 92 }] }),
    ...overrides,
  }
  const fetchFn = async (url) => {
    const path = url.replace('https://api.fantasyeg.com/api/v1', '')
    seen.push(path)
    if (!routes[path]) throw new Error(`unstubbed path ${path}`)
    return routes[path]
  }
  return { read: apiReader({ fetchFn }), seen }
}

test('a snapshot carries everything the calendar can draw on', async () => {
  const { read } = stubApi()
  const data = await fetchGameweekData({ gameweek: 4, read })

  assert.equal(data.fixtures.length, 1)
  assert.equal(data.previousFixtures.length, 1)
  assert.equal(data.gwStandings.length, 1)
  assert.equal(data.topPlayers.length, 1)
  assert.equal(data.captainCandidates.length, 2)
  assert.deepEqual(data.notes, [])
})

// The prize card congratulates a manager and promises him his club's shirt, and the shirt goes to
// the highest scorer who played NO chip. `/gameweeks/:gw/winner` is rank 1, chips and all — asking
// it for the prize is how GW4's card congratulated a Bench Boost manager on 93 points for a prize
// that belonged to the chip-free manager at rank 4, on Facebook and Instagram.
test('the prize subject is the chip-free winner, and rank 1 is never asked for', async () => {
  const { read, seen } = stubApi()
  const data = await fetchGameweekData({ gameweek: 4, read })

  assert.equal(data.shirtWinner.name, 'Mohamed Sadek')
  assert.ok(seen.includes('/gameweeks/4/shirt-winner'))
  assert.equal(seen.some((p) => p.endsWith('/winner')), false, 'rank 1 must not be read')
})

// Every manager chipped. The API answers with a body of `null` rather than an error, because it is
// a real outcome of a real round — and a round with no shirt must publish no shirt card.
test('a round where everybody chipped leaves no prize subject', async () => {
  const { read } = stubApi({ '/gameweeks/4/shirt-winner': ok(null) })
  const data = await fetchGameweekData({ gameweek: 4, read })
  assert.equal(data.shirtWinner, null)
})

test('a club code becomes the short Arabic name a card prints', () => {
  return stubApi().read('/clubs').then(async () => {
    const { read } = stubApi()
    const data = await fetchGameweekData({ gameweek: 4, read })
    assert.equal(data.standings[0].clubShort, 'الأهلي')
    assert.equal(data.topPlayers[0].clubShort, 'الزمالك')
  })
})

test('a paginated payload is unwrapped, a plain one is not', async () => {
  const { read } = stubApi()
  const data = await fetchGameweekData({ gameweek: 4, read })
  assert.equal(data.captainCandidates[0].id, 2, 'players are paginated')
  assert.equal(data.standings[0].club, 'AHL', 'standings are a plain array')
})

test('risers and fallers arrive as one list, biggest move first', async () => {
  const { read } = stubApi()
  const data = await fetchGameweekData({ gameweek: 4, read })
  assert.deepEqual(data.priceChanges.map((c) => c.change), [-0.5, 0.2])
})

// An unsettled round has no winner and no player points, and the API says so with a 404 rather
// than an empty list. That is an answer, not a failure.
test('a gameweek that has not settled leaves a note, not an exception', async () => {
  const { read } = stubApi({
    '/gameweeks/4/standings?limit=3': fail(404, 'GAMEWEEK_NOT_SETTLED'),
    '/gameweeks/4/top-players?limit=50': fail(404, 'GAMEWEEK_NOT_SETTLED'),
  })
  const data = await fetchGameweekData({ gameweek: 4, read })

  assert.equal(data.gwStandings, null)
  assert.equal(data.topPlayers, null)
  assert.deepEqual(data.notes, [
    'gwStandings: GAMEWEEK_NOT_SETTLED',
    'topPlayers: GAMEWEEK_NOT_SETTLED',
  ])
})

// /gameweeks/:gw/top-players is new. An API that predates it 404s with no machine code, and
// "the endpoint is not deployed" must not read like "the round is not settled".
test('an endpoint the deployment does not have yet says so in its own words', async () => {
  const { read } = stubApi({
    '/gameweeks/4/top-players?limit=50': { ok: false, status: 404, json: async () => ({}) },
  })
  const data = await fetchGameweekData({ gameweek: 4, read })
  assert.match(data.notes.join(''), /topPlayers: not served by/)
})

test('a genuine failure is thrown, never turned into a missing card', async () => {
  const { read } = stubApi({ '/standings': fail(500, 'INTERNAL') })
  await assert.rejects(() => fetchGameweekData({ gameweek: 4, read }), /GET \/standings failed: INTERNAL/)
})

test('the first gameweek does not ask for a round before it', async () => {
  const { read, seen } = stubApi({ '/fixtures?gw=1': ok([]), '/gameweeks/1/standings?limit=3': fail(404, 'GAMEWEEK_NOT_SETTLED'), '/gameweeks/1/top-players?limit=50': fail(404, 'GAMEWEEK_NOT_SETTLED'), '/gameweeks/1/shirt-winner': fail(404, 'GAMEWEEK_NOT_SETTLED'), '/gameweeks/1/team-of-week?formations=3-4-3,3-5-2,4-3-3,4-4-2,4-5-1,5-2-3,5-3-2,5-4-1': fail(404, 'GAMEWEEK_NOT_SETTLED') })
  await fetchGameweekData({ gameweek: 1, read })
  assert.equal(seen.some((p) => p.includes('gw=0')), false)
})

// Sorting the whole league by form offers four names nobody would captain. The candidates are the
// expensive players, ranked by who is in form among them.
test('captain candidates come from the price list, ordered by form', async () => {
  const { read, seen } = stubApi()
  const data = await fetchGameweekData({ gameweek: 4, read })

  assert.ok(seen.includes('/players?sortBy=price&per_page=12'))
  assert.deepEqual(data.captainCandidates.map((p) => p.id), [2, 1])
})

// ── Retrying the network, and only the network ───────────────────────────────
// `author.yml` failed five consecutive scheduled runs on 2026-09-04 and once more on 09-05, every
// one of them `fetch failed` reaching the live API. One dropped socket cost a whole authoring
// pass, and fetchGameweekData opens ten of these at once, so the odds compound.

const netError = () => {
  const e = new TypeError('fetch failed')
  e.cause = Object.assign(new Error('other side closed'), { code: 'UND_ERR_SOCKET' })
  return e
}

test('a read that succeeds first time is not retried', async () => {
  let calls = 0
  const read = apiReader({ fetchFn: async () => { calls += 1; return ok([1, 2]) }, sleep: async () => {} })
  assert.deepEqual(await read('/fixtures'), [1, 2])
  assert.equal(calls, 1)
})

test('a dropped socket is retried and can still succeed', async () => {
  let calls = 0
  const read = apiReader({
    fetchFn: async () => { calls += 1; if (calls < 3) throw netError(); return ok([1]) },
    sleep: async () => {},
  })
  assert.deepEqual(await read('/fixtures'), [1])
  assert.equal(calls, 3)
})

// The whole point of the retry helper: an ANSWER must not be repeated. GAMEWEEK_NOT_SETTLED is
// how the API says "not yet", and `optional` depends on it arriving promptly — retrying it would
// stall every settle-day card behind four pointless round trips.
test('a "not yet" answer is not retried', async () => {
  let calls = 0
  const read = apiReader({
    fetchFn: async () => { calls += 1; return fail(404, 'GAMEWEEK_NOT_SETTLED') },
    sleep: async () => {},
  })
  await assert.rejects(() => read('/gameweeks/9/shirt-winner'), /GAMEWEEK_NOT_SETTLED/)
  assert.equal(calls, 1)
})

test('an http error is not retried', async () => {
  let calls = 0
  const read = apiReader({ fetchFn: async () => { calls += 1; return fail(500, 'BOOM') }, sleep: async () => {} })
  await assert.rejects(() => read('/clubs'), /BOOM/)
  assert.equal(calls, 1)
})

test('it gives up after the attempt budget rather than hanging the run', async () => {
  let calls = 0
  const read = apiReader({ fetchFn: async () => { calls += 1; throw netError() }, sleep: async () => {} })
  await assert.rejects(() => read('/fixtures'), /fetch failed/)
  assert.equal(calls, 4)
})

// ── off days ─────────────────────────────────────────────────────────────────

test('the off-day slate reads the market, season totals, the board and the round just played', async () => {
  const { read } = stubApi()
  const data = await fetchGameweekData({ gameweek: 4, read })
  assert.equal(data.players[0].clubShort, 'الزمالك')
  assert.equal(data.players[0].photoUrl, 'https://api.fantasyeg.com/api/v1/assets/players/7.jpg')
  assert.equal(data.seasonStats[0].clubShort, 'الزمالك')
  assert.equal(data.leaderboard[0].teamName, 'Smsm')
  assert.equal(data.priceChangesToday, null, 'a quiet day of prices is no card, not an empty one')
  assert.equal(data.previousRound.topPlayer.points, 16)
  assert.equal(data.previousRound.topManager.gwPts, 92)
  assert.deepEqual(data.seasonFixtures.map((f) => f.gw), [3, 4])
})

test('a missing off-day endpoint costs its cards, not the pass', async () => {
  const { read } = stubApi({ '/players/season-stats': fail(404, 'Not Found') })
  const data = await fetchGameweekData({ gameweek: 4, read })
  assert.equal(data.seasonStats, null)
  assert.ok(data.notes.some((n) => n.startsWith('seasonStats')))
})
