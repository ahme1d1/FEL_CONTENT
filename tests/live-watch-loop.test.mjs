import { test } from 'node:test'
import assert from 'node:assert/strict'
import { perform } from '../live/actions.mjs'
import { watchMatches } from '../live/watch-loop.mjs'

const KICKOFF = Date.parse('2026-12-24T18:00:00Z')
const MIN = 60_000
const fixture = { gw: 12, home: 'CRA', away: 'AHL', homeClub: { short: 'سيراميكا' }, awayClub: { short: 'الأهلي' }, kickoffAt: new Date(KICKOFF).toISOString(), status: 'SCHEDULED' }
const H1 = 'gw12-live-CRA-AHL-h1-fb-feed'
const FT = 'gw12-live-CRA-AHL-ft-fb-feed'
const goal = (min, name = 'زيزو', side = 'home') => ({ kind: 'goal', side, club: side === 'home' ? 'CRA' : 'AHL', playerId: name?.length ?? null, name, minute: `${min}'`, at: new Date(KICKOFF + min * MIN).toISOString() })

/** Everything a page says when nothing but goals is happening. */
const QUIET = { reds: [], isHalfTime: false, halfTimeAt: null, halves: { first: fixture.kickoffAt, second: null }, lineups: { home: null, away: null } }

/**
 * A match that plays itself on a fake clock: `script` maps a minute to what the page shows from then
 * on. Everything the loop talks to is recorded; nothing here is asserted for its own sake.
 */
function stage({ script, start = -5, ledger = [], over = {} }) {
  let now = KICKOFF + start * MIN
  const seen = { sources: [], posts: [], amends: [], alerts: [], saves: 0, order: [], reads: 0 }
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
        return { filgoalId: 375978, home: 'CRA', away: 'AHL', status: p?.status ?? 'other', endedAt: p?.endedAt ?? null, homeScore: goals.filter((g) => g.side === 'home').length, awayScore: goals.filter((g) => g.side === 'away').length, goals, ...QUIET, ...p?.more }
      },
    },
    render: async (source) => { seen.sources.push(source); return Buffer.from(source.card) },
    publish: async ({ caption, image }) => { seen.order.push('publish'); seen.posts.push({ at: (now - KICKOFF) / MIN, caption, card: image.toString() }); return { postId: `77_${seen.posts.length}`, remoteId: String(seen.posts.length) } },
    amend: async (a) => { seen.amends.push(a) },
    notify: async ({ text }) => { seen.alerts.push(text) },
    clock: { now: () => now, sleep: async (ms) => { now += ms } },
    log: () => {},
    ...over,
  }
  return { deps, seen, book, minute: () => (now - KICKOFF) / MIN }
}
const at = (min) => new Date(KICKOFF + min * MIN).toISOString()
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
  // Ten more minutes, in case the last goal is taken away or the score is corrected.
  assert.ok(s.minute() > 120 && s.minute() < 123, `stopped at minute ${s.minute()}`)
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

test('a post that may have gone out is never resent and asks a person to look', async () => {
  let tries = 0
  const s = stage({ script: { 0: { status: 'live', goals: [goal(1)] } }, start: 1, over: { maxMs: 5 * MIN, publish: async () => { tries += 1; throw new TypeError('fetch failed') } } })
  await watchMatches(s.deps)
  assert.equal(tries, 1)
  assert.deepEqual(state(s.book, H1), ['claimed', 'unconfirmed'])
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
  const ledger = [{ id: H1, state: 'claimed' }, { id: H1, state: 'published', postId: '77_1', scorer: { playerId: g.playerId, kind: 'goal' }, at: g.at }]
  const s = stage({ script: { 0: { status: 'live', goals: [g] } }, start: 22, ledger, over: { maxMs: 10 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts, [])
})

test('with nothing to watch it leaves at once', async () => {
  const s = stage({ script: {}, start: -120 })
  await watchMatches(s.deps)
  assert.equal(s.seen.reads, 0)
})

/* ── review, 2026-12-23 ── */

test('a goal taken away for two minutes and given back stays one post', async () => {
  const g = goal(20)
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [g] }, 23: { status: 'live' }, 25: { status: 'live', goals: [g] } }, start: 19, over: { maxMs: 15 * MIN } })
  await watchMatches(s.deps)
  assert.equal(s.seen.posts.length, 1)
  assert.deepEqual(state(s.book, H1), ['claimed', 'published', 'cancelled', 'restored'])
  assert.match(s.seen.amends[1].caption, /جوووووول/)
})

test('a scorer renamed for half a minute does not touch the caption', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [goal(20)] }, 23: { status: 'live', goals: [goal(20, 'إمام عاشور')] }, 23.5: { status: 'live', goals: [goal(20)] } }, start: 19, over: { maxMs: 10 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.amends, [])
})

test('goals that never add up to the score raise one alert', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 10: { status: 'live', goals: [goal(10, null)] } }, start: 5, over: { maxMs: 25 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts, [])
  assert.equal(s.seen.alerts.length, 1)
  assert.match(s.seen.alerts[0], /سيراميكا - الأهلي/)
})

test('a scorer named within a couple of minutes raises no alert', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 10: { status: 'live', goals: [goal(10, null)] }, 12: { status: 'live', goals: [goal(10)] } }, start: 5, over: { maxMs: 15 * MIN } })
  await watchMatches(s.deps)
  assert.equal(s.seen.posts.length, 1)
  assert.deepEqual(s.seen.alerts, [])
})

test('an action that throws is reported, and the other match is still followed', async () => {
  const other = { ...fixture, home: 'PTJ', away: 'MOD', homeClub: { short: 'بتروجت' }, awayClub: { short: 'مودرن' } }
  const g = goal(1)
  const s = stage({ script: { 0: { status: 'live', goals: [g] } }, start: 1, over: { maxMs: 4 * MIN } })
  s.deps.fixtures = [{ ...fixture, homeClub: null }, other]
  const page = s.deps.reader.match
  s.deps.reader.day = async () => [1, 2]
  s.deps.reader.match = async (id) => (id === 1 ? page() : { ...(await page()), home: 'PTJ', away: 'MOD', goals: [{ ...g, club: 'PTJ' }] })
  await watchMatches(s.deps)
  assert.equal(s.seen.posts.length, 1)
  assert.match(s.seen.posts[0].caption, /بتروجت/)
  assert.equal(s.seen.alerts.length, 1)
})

test('a claim left by a watcher that died is reported once, then closed', async () => {
  const g = goal(20)
  const ledger = [{ id: H1, state: 'claimed', scorer: { playerId: g.playerId, kind: 'goal' }, at: g.at }]
  const s = stage({ script: { 0: { status: 'live', goals: [g] } }, start: 22, ledger, over: { maxMs: 10 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts, [])
  assert.deepEqual(state(s.book, H1), ['claimed', 'unconfirmed'])
  assert.equal(s.seen.alerts.length, 1)
  await watchMatches({ ...s.deps, maxMs: MIN })
  assert.equal(s.seen.alerts.length, 1)
})

test('a result changed after full time corrects the caption of the result card', async () => {
  const g = goal(20)
  const end = { status: 'finished', endedAt: at(95) }
  const s = stage({ script: { 0: { status: 'live', goals: [g] }, 95: { ...end, goals: [g] }, 98: { ...end, goals: [] } }, start: 90 })
  await watchMatches(s.deps)
  const last = s.seen.amends.find((a) => a.postId === '77_1')
  assert.match(last.caption, /سيراميكا 0 - 0 الأهلي/)
})

/* ── assists ── */

const assistedAt = (minute, name) => (s) => async () => ({ misses: [], goals: s.minute() >= minute ? [{ side: 'home', scorer: 'زيزو', assist: name, minute: 20 }] : [] })

test('a goal waits a little for its assist, and goes out with it', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [goal(20)] } }, start: 19, over: { maxMs: 8 * MIN } })
  s.deps.secondSite = assistedAt(21, 'إمام عاشور')(s)
  await watchMatches(s.deps)
  assert.equal(s.seen.posts.length, 1)
  assert.equal(s.seen.sources[0].data.assist.name, 'إمام عاشور')
  assert.ok(s.seen.posts[0].at < 21.5, `went out at ${s.seen.posts[0].at}`)
})

test('a goal listed without an assist goes out after the short wait', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [goal(20)] } }, start: 19, over: { maxMs: 8 * MIN } })
  s.deps.secondSite = assistedAt(20, null)(s)
  await watchMatches(s.deps)
  assert.ok(s.seen.posts[0].at < 23.5)
  assert.equal(s.seen.sources[0].data.assist, null)
})

test('a goal is never held back for long by a missing or broken assist source', async () => {
  for (const secondSite of [async () => null, async () => ({ goals: [], misses: [] }), async () => { throw new Error('HTTP 500') }]) {
    const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [goal(20)] } }, start: 19, over: { maxMs: 8 * MIN, secondSite } })
    await watchMatches(s.deps)
    assert.equal(s.seen.posts.length, 1)
    assert.ok(s.seen.posts[0].at < 23.5, `went out at ${s.seen.posts[0].at}`)
  }
})

test('a penalty does not wait for an assist', async () => {
  const s = stage({ script: { 0: { status: 'live' }, 20: { status: 'live', goals: [{ ...goal(20), kind: 'penalty' }] } }, start: 19, over: { maxMs: 8 * MIN, secondSite: async () => null } })
  await watchMatches(s.deps)
  assert.ok(s.seen.posts[0].at < 21.5, `went out at ${s.seen.posts[0].at}`)
})

/* ── red cards, missed penalties, half time and line-ups ── */

const RED = 'gw12-live-CRA-AHL-red-501-fb-feed'
const redAt = (min) => ({ kind: 'red', side: 'home', club: 'CRA', playerId: 501, name: 'أحمد رمضان', minute: `${min}'`, at: at(min) })
const live = (more = {}) => ({ status: 'live', more })

test('a red card goes out within a minute of being listed', async () => {
  const s = stage({ script: { 0: live(), 30: live({ reds: [redAt(30)] }) }, start: 28, over: { maxMs: 6 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts.map((p) => p.card), ['V2_RED_CARD'])
  assert.ok(s.seen.posts[0].at < 31.5, `went out at ${s.seen.posts[0].at}`)
  assert.match(s.seen.posts[0].caption, /أحمد رمضان/)
  assert.deepEqual(state(s.book, RED), ['claimed', 'published'])
  assert.equal(s.book.at(-1).kind, 'liveRed')
})

// 24 Dec 2026, CRA 2-2 AHL: the first name was wrong, and both real men were refused as after the result.
test('two red cards named after the result each go out once, and the wrong man is corrected', async () => {
  const over = (reds) => ({ status: 'finished', endedAt: at(110), more: { reds } })
  const sentOff = (side, playerId, name) => ({ ...redAt(111), side, club: side === 'home' ? 'CRA' : 'AHL', playerId, name })
  const wrong = sentOff('home', 25079, 'لاعب آخر')
  const real = [sentOff('home', 18062, 'محمد بسام'), sentOff('away', 22404, 'ياسر إبراهيم')]
  const s = stage({ script: { 0: live(), 111: over([wrong]), 118: over(real) }, start: 109 })
  await watchMatches(s.deps)
  const idOf = (man) => `gw12-live-CRA-AHL-red-${man.playerId}-fb-feed`
  assert.deepEqual(state(s.book, idOf(wrong)), ['claimed', 'published', 'cancelled'])
  for (const man of real) assert.deepEqual(state(s.book, idOf(man)), ['claimed', 'published'])
})

test('a red card taken back is corrected once, after a minute without it', async () => {
  const s = stage({ script: { 0: live(), 30: live({ reds: [redAt(30)] }), 33: live() }, start: 28, over: { maxMs: 12 * MIN } })
  await watchMatches(s.deps)
  assert.equal(s.seen.amends.length, 1)
  assert.match(s.seen.amends[0].caption, /تصحيح/)
  assert.deepEqual(state(s.book, RED), ['claimed', 'published', 'cancelled'])
  assert.equal(s.seen.alerts.length, 1)
})

const missedFrom = (minute, misses) => (s) => async () => ({ goals: [], misses: s.minute() >= minute ? misses : [] })

test('a missed penalty from the second site goes out once', async () => {
  const s = stage({ script: { 0: live() }, start: 28, over: { maxMs: 8 * MIN } })
  s.deps.secondSite = missedFrom(30, [{ minute: 30, side: 'away', name: 'اشرف بنشرقي' }])(s)
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts.map((p) => p.card), ['V2_PENALTY_MISS'])
  assert.deepEqual([s.book.at(-1).side, s.book.at(-1).minute], ['away', 30])
})

test('a second site that goes down does not take a missed penalty back', async () => {
  const s = stage({ script: { 0: live() }, start: 28, over: { maxMs: 15 * MIN } })
  const listed = missedFrom(30, [{ minute: 30, side: 'away', name: 'اشرف بنشرقي' }])(s)
  s.deps.secondSite = async () => { if (s.minute() > 34) throw new Error('HTTP 500'); return listed() }
  await watchMatches(s.deps)
  assert.equal(s.seen.posts.length, 1)
  assert.deepEqual(s.seen.amends, [])
})

test('half time goes out as the break begins, and only once', async () => {
  const s = stage({ script: { 0: live(), 47: live({ isHalfTime: true, halfTimeAt: at(47) }), 62: live() }, start: 45, over: { maxMs: 25 * MIN } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts.map((p) => p.card), ['V2_HALF_TIME'])
  assert.ok(s.seen.posts[0].at < 48.5, `went out at ${s.seen.posts[0].at}`)
})

const eleven = { formation: '4-3-3', lines: [['محمد الشناوي'], ['محمد هاني', 'ياسر إبراهيم', 'ياسين مرعي', 'أحمد كوكا'], ['مروان عطية', 'إمام عاشور', 'أحمد زيزو'], ['علي محمود', 'أشرف بنشرقي', 'جراديشار']].map((l, i) => l.map((name, j) => ({ playerId: i * 10 + j, name }))) }

test('a line-up goes out when it is listed, and the log says how early that was', async () => {
  const logged = []
  const s = stage({ script: { '-90': { status: 'other' }, '-58': { status: 'other', more: { lineups: { home: null, away: eleven } } } }, start: -90, over: { maxMs: 60 * MIN, log: (l) => logged.push(l) } })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts.map((p) => p.card), ['V2_LINEUP'])
  assert.ok(s.seen.posts[0].at < -56, `went out at ${s.seen.posts[0].at}`)
  assert.ok(logged.some((l) => /line-up.*AHL.*5[78] min before kickoff/i.test(l)), logged.join('\n'))
})

/* ── handing over ── */

const FIVE = { ...fixture, home: 'GON', away: 'GHZ', homeClub: { short: 'الجونة' }, awayClub: { short: 'المحلة' }, kickoffAt: new Date(KICKOFF - 180 * MIN).toISOString() }

// 5:00 PM and 8:00 PM matches joined by an early line-up are one six-hour watch, past GitHub's limit.
test('a long watch hands over between matches, never during one', async () => {
  const over = { status: 'finished', endedAt: at(-65) }
  const s = stage({ script: { '-180': live(), '-65': over }, start: -190 })
  s.deps.fixtures = [FIVE, fixture]
  const page = s.deps.reader.match
  s.deps.reader.day = async () => [1, 2]
  s.deps.reader.match = async (id) => (id === 1 ? { ...(await page()), home: 'GON', away: 'GHZ' } : { ...(await page()), status: 'other', endedAt: null })
  await watchMatches(s.deps)
  assert.deepEqual(s.seen.posts.map((p) => p.card), ['V2_FULL_TIME'])
  assert.ok(s.minute() > -56 && s.minute() < -50, `left at minute ${s.minute()}`)
})

test('a watch that has only just begun does not hand over', async () => {
  const s = stage({ script: { '-90': { status: 'other' } }, start: -90, over: { maxMs: 60 * MIN } })
  await watchMatches(s.deps)
  assert.ok(s.minute() >= -30, `left at minute ${s.minute()}`)
})

// The last line of defence: whatever the decision says, one id is one post.
test('an id already in the ledger is never put up again', async () => {
  const s = stage({ script: { 0: live() }, start: 28 })
  const incident = redAt(28)
  const action = { type: 'red', id: RED, incident, homeScore: 0, awayScore: 0 }
  const args = { action, fixture, current: null, deps: s.deps, alert: { once: async () => {} } }
  await perform(args)
  await perform(args)
  await perform({ ...args, action: { type: 'skip', id: RED, reason: 'too old', incidentType: 'red', incident } })
  assert.equal(s.seen.posts.length, 1)
  assert.deepEqual(state(s.book, RED), ['claimed', 'published'])
})
