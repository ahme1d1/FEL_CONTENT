import { test } from 'node:test'
import assert from 'node:assert/strict'
import { watchMatches } from '../live/watch-loop.mjs'

const KICKOFF = Date.parse('2026-12-24T18:00:00Z')
const MIN = 60_000
const fixture = { gw: 12, home: 'CRA', away: 'AHL', homeClub: { short: 'سيراميكا' }, awayClub: { short: 'الأهلي' }, kickoffAt: new Date(KICKOFF).toISOString(), status: 'SCHEDULED' }
const H1 = 'gw12-live-CRA-AHL-h1-fb-feed'
const FT = 'gw12-live-CRA-AHL-ft-fb-feed'
const goal = (min, name = 'زيزو', side = 'home') => ({ kind: 'goal', side, club: side === 'home' ? 'CRA' : 'AHL', playerId: name.length, name, minute: `${min}'`, at: new Date(KICKOFF + min * MIN).toISOString() })

/**
 * A match that plays itself on a fake clock: `script` maps a minute to what the page shows from then
 * on. Everything the loop talks to is recorded; nothing here is asserted for its own sake.
 */
function stage({ script, start = -5, ledger = [], over = {} }) {
  let now = KICKOFF + start * MIN
  const seen = { posts: [], amends: [], alerts: [], saves: 0, order: [], reads: 0 }
  const book = [...ledger]
  const pageAt = (t) => Object.entries(script).map(([m, v]) => [Number(m), v]).sort((a, b) => a[0] - b[0]).filter(([m]) => KICKOFF + m * MIN <= t).at(-1)?.[1]
  const deps = {
    fixtures: [fixture],
    players: [],
    ledger: { read: () => book, append: (r) => { book.push(r); seen.order.push(`${r.state}:${r.id}`) }, save: async () => { seen.saves += 1; seen.order.push('save') } },
    reader: {
      day: async () => [375978],
      match: async () => {
        seen.reads += 1
        const p = pageAt(now)
        if (p instanceof Error) throw p
        const goals = p?.goals ?? []
        return { filgoalId: 375978, home: 'CRA', away: 'AHL', status: p?.status ?? 'other', endedAt: p?.endedAt ?? null, homeScore: goals.filter((g) => g.side === 'home').length, awayScore: goals.filter((g) => g.side === 'away').length, goals }
      },
    },
    render: async (source) => Buffer.from(source.card),
    publish: async ({ caption, image }) => { seen.order.push('publish'); seen.posts.push({ at: (now - KICKOFF) / MIN, caption, card: image.toString() }); return { postId: `77_${seen.posts.length}`, remoteId: String(seen.posts.length) } },
    amend: async (a) => { seen.amends.push(a) },
    notify: async ({ text }) => { seen.alerts.push(text) },
    clock: { now: () => now, sleep: async (ms) => { now += ms } },
    log: () => {},
    ...over,
  }
  return { deps, seen, book, minute: () => (now - KICKOFF) / MIN }
}
const state = (book, id) => book.filter((r) => r.id === id).map((r) => r.state)

test('a whole match: one goal post, one full-time post, then the watcher stops', async () => {
  const g = goal(20)
  const s = stage({ script: { 0: { status: 'live' }, 21: { status: 'live', goals: [g] }, 110: { status: 'finished', goals: [g], endedAt: new Date(KICKOFF + 110 * MIN).toISOString() } } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts.map((p) => p.card), ['V2_GOAL', 'V2_FULL_TIME'])
  assert.ok(s.seen.posts[0].at < 22.5, `goal went out at minute ${s.seen.posts[0].at}`)
  assert.ok(s.seen.posts[1].at < 111.5, `full time went out at minute ${s.seen.posts[1].at}`)
  assert.deepEqual(state(s.book, H1), ['claimed', 'published'])
  assert.deepEqual(state(s.book, FT), ['claimed', 'published'])
  assert.deepEqual(s.seen.alerts, [])
  assert.ok(s.minute() < 113, `still watching at minute ${s.minute()}`)
})

// The claim must be off this machine before Facebook is called: a runner that dies in between is
// replaced by one that knows nothing but the saved ledger.
test('the claim is saved before the post goes out', async () => {
  const g = goal(20)
  const s = stage({ script: { 0: { status: 'live' }, 21: { status: 'live', goals: [g] } }, start: 19, over: { maxMs: 5 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.order.slice(0, 5), [`claimed:${H1}`, 'save', 'publish', `published:${H1}`, 'save'])
  const record = s.book.at(-1)
  assert.deepEqual([record.kind, record.postId, record.remoteId, record.scorer], ['liveGoal', '77_1', '1', { playerId: g.playerId, kind: 'goal' }])
})

test('a claim that cannot be saved is not posted', async () => {
  const s = stage({ script: { 0: { status: 'live', goals: [goal(1)] } }, start: 1, over: { maxMs: 3 * MIN } })
  s.deps.ledger.save = async () => { throw new Error('push refused') }
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts, [])
  assert.equal(s.seen.alerts.length, 1)
  assert.match(s.seen.alerts[0], /push refused/)
})

test('a refused post is closed as failed and raises one alert', async () => {
  const s = stage({ script: { 0: { status: 'live', goals: [goal(1)] } }, start: 1, over: { maxMs: 5 * MIN, publish: async () => { throw Object.assign(new Error('Bad token'), { refused: true }) } } })
  await watchMatches(s.deps)
  assert.deepEqual(state(s.book, H1), ['claimed', 'failed'])
  assert.equal(s.seen.alerts.length, 1)
})

test('a post that may have gone out stays claimed and asks a person to look', async () => {
  let tries = 0
  const s = stage({ script: { 0: { status: 'live', goals: [goal(1)] } }, start: 1, over: { maxMs: 5 * MIN, publish: async () => { tries += 1; throw new TypeError('fetch failed') } } })
  await watchMatches(s.deps)
  assert.equal(tries, 1)
  assert.deepEqual(state(s.book, H1), ['claimed'])
  assert.match(s.seen.alerts.join(), /page/)
})

test('a card that will not draw is tried again on the next read', async () => {
  let tries = 0
  const s = stage({ script: { 0: { status: 'live', goals: [goal(1)] } }, start: 1, over: { maxMs: 5 * MIN, render: async (src) => { tries += 1; if (tries === 1) throw new Error('browser gone'); return Buffer.from(src.card) } } })
  await watchMatches(s.deps)
  assert.equal(s.seen.posts.length, 1)
  assert.equal(s.seen.alerts.length, 1)
})

test('a cancelled goal has its caption changed, once, after a minute without it', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [goal(20)] }, 23: { status: 'live' } }, start: 19, over: { maxMs: 15 * MIN } })
  await watchMatches(s.deps)
  assert.equal(s.seen.amends.length, 1)
  assert.equal(s.seen.amends[0].postId, '77_1')
  assert.match(s.seen.amends[0].caption, /اتلغى/)
  assert.deepEqual(state(s.book, H1), ['claimed', 'published', 'cancelled'])
  assert.equal(s.seen.alerts.length, 1)
})

test('a goal missing for half a minute is not cancelled', async () => {
  const g = goal(20)
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [g] }, 23: { status: 'live' }, 23.6: { status: 'live', goals: [g] } }, start: 19, over: { maxMs: 10 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.amends, [])
  assert.equal(s.seen.posts.length, 1)
})

test('a corrected scorer changes the caption of the same post', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [goal(20)] }, 23: { status: 'live', goals: [goal(20, 'إمام عاشور')] } }, start: 19, over: { maxMs: 10 * MIN } })
  await watchMatches(s.deps)
  assert.equal(s.seen.posts.length, 1)
  assert.equal(s.seen.amends.length, 1)
  assert.match(s.seen.amends[0].caption, /إمام عاشور/)
  assert.equal(s.book.at(-1).state, 'corrected')
})

test('five unreadable minutes raise one alert, and recovery says so', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 10: new Error('HTTP 503'), 25: { status: 'live' } }, start: 5, over: { maxMs: 30 * MIN } })
  await watchMatches(s.deps)
  assert.equal(s.seen.alerts.length, 2)
  assert.match(s.seen.alerts[0], /503/)
  assert.match(s.seen.alerts[1], /again/)
})

test('one failed read is not an alert', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 10: new Error('HTTP 503'), 11: { status: 'live' } }, start: 5, over: { maxMs: 20 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.alerts, [])
})

test('a match FilGoal does not list is reported, and the watcher keeps looking', async () => {
  let days = 0
  const s = stage({ script: { 0: { status: 'live' } }, over: { maxMs: 40 * MIN } })
  s.deps.reader.day = async () => { days += 1; return [] }
  await watchMatches(s.deps)
  assert.equal(s.seen.alerts.length, 1)
  assert.ok(days > 1)
})

test('a restarted watcher does not replay what is already up', async () => {
  const g = goal(20)
  const ledger = [{ id: H1, state: 'claimed' }, { id: H1, state: 'published', postId: '77_1', scorer: { playerId: g.playerId, kind: 'goal' } }]
  const s = stage({ script: { 0: { status: 'live', goals: [g] } }, start: 22, ledger, over: { maxMs: 10 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts, [])
})

test('with nothing to watch it leaves at once', async () => {
  const s = stage({ script: {}, start: -120 })
  await watchMatches(s.deps)
  assert.equal(s.seen.reads, 0)
})
