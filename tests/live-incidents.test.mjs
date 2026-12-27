import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decide } from '../live/detect.mjs'
import { decideIncidents } from '../live/incidents.mjs'

const T0 = Date.parse('2026-12-24T18:00:00Z')
const at = (min) => new Date(T0 + min * 60_000).toISOString()
const PREFIX = 'gw12-live-CRA-AHL'
const RED = `${PREFIX}-red-501-fb-feed`
const PEN = `${PREFIX}-pen-a1-fb-feed`
const HALF = `${PREFIX}-ht-fb-feed`

const red = (min, over = {}) => ({ kind: 'red', side: 'home', club: 'CRA', playerId: 501, name: 'أحمد رمضان', minute: `${min}'`, at: at(min), ...over })
const miss = (minute, over = {}) => ({ minute, side: 'away', name: 'اشرف بنشرقي', ...over })
const eleven = (name) => ({ formation: '4-3-3', lines: [[{ playerId: 1, name }], [], [], []] })
const snap = (over = {}) => ({
  home: 'CRA', away: 'AHL', status: 'live', homeScore: 1, awayScore: 0, goals: [], reds: [], misses: [],
  isHalfTime: false, halfTimeAt: null, halves: { first: at(0), second: null }, lineups: { home: null, away: null }, ...over,
})
const run = (previous, current, { ledger = [], min = 0 } = {}) =>
  decideIncidents({ gameweek: 12, kickoffAt: at(0), previous, current, ledger, now: T0 + min * 60_000 })
const types = (result) => result.actions.map((a) => [a.type, a.id])

/* ── red cards ── */

test('a red card seen in two reads is posted once, with the score', () => {
  const s = snap({ reds: [red(30)] })
  const { actions } = run(s, s, { min: 31 })
  assert.deepEqual(types({ actions }), [['red', RED]])
  assert.deepEqual([actions[0].homeScore, actions[0].awayScore, actions[0].incident.name], [1, 0, 'أحمد رمضان'])
  assert.deepEqual(run(s, s, { min: 31, ledger: [{ id: RED, state: 'published', postId: '1_1' }] }).actions, [])
})

test('a red card seen once waits for the next read, and asks for it soon', () => {
  const result = run(snap(), snap({ reds: [red(30)] }), { min: 31 })
  assert.deepEqual(result, { actions: [], pending: true })
  assert.equal(run(snap(), snap(), { min: 31 }).pending, false)
})

test('a red card with no player named yet waits for the name', () => {
  const s = snap({ reds: [red(30, { playerId: null, name: null })] })
  assert.deepEqual(run(s, s, { min: 31 }).actions, [])
})

test('a red card over ten minutes old is closed as skipped, not posted', () => {
  const s = snap({ reds: [red(30)] })
  assert.deepEqual(types(run(s, s, { min: 41 })), [['skip', RED]])
})

const RESULT = { id: `${PREFIX}-ft-fb-feed`, state: 'published' }

// 24 Dec 2026: the site named the wrong man at the whistle and the right two seven minutes later.
test('a red card listed after the result is still posted, while it is fresh', () => {
  const s = snap({ status: 'finished', reds: [red(90)] })
  assert.deepEqual(types(run(s, s, { min: 98, ledger: [RESULT] })), [['red', RED]])
  assert.deepEqual(run(s, s, { min: 98, ledger: [RESULT, { id: RED, state: 'published', postId: '1_1' }] }).actions, [])
})

test('a red card listed too long after it happened is closed as skipped, result or not', () => {
  const s = snap({ status: 'finished', reds: [red(90)] })
  assert.deepEqual(types(run(s, s, { min: 101, ledger: [RESULT] })), [['skip', RED]])
})

test('no missed penalty is posted once the result is up', () => {
  const s = snap({ status: 'finished', misses: [miss(90)], halves: { first: at(-15), second: at(45) } })
  assert.deepEqual(run(s, s, { min: 92, ledger: [RESULT] }).actions, [])
})

test('a red card taken back after posting is corrected, and given back is restored', () => {
  const up = [{ id: RED, state: 'published', postId: '1_1' }]
  const [cancelled] = run(snap(), snap(), { min: 33, ledger: up }).actions
  assert.deepEqual([cancelled.type, cancelled.id, cancelled.postId, cancelled.homeScore], ['cancelIncident', RED, '1_1', 1])

  const back = snap({ reds: [red(30)] })
  const [restored] = run(back, back, { min: 35, ledger: [...up, { id: RED, state: 'cancelled' }] }).actions
  assert.deepEqual([restored.type, restored.postId, restored.incident.name], ['restoreIncident', '1_1', 'أحمد رمضان'])
})

/* ── missed penalties ── */

test('a missed penalty seen in two reads is posted once', () => {
  const s = snap({ misses: [miss(20)] })
  assert.deepEqual(types(run(s, s, { min: 22 })), [['penaltyMiss', PEN]])
  const ledger = [{ id: PEN, state: 'published', postId: '1_2', side: 'away', minute: 20 }]
  assert.deepEqual(run(s, s, { min: 22, ledger }).actions, [])
})

test('a miss whose minute or spelling is edited is still the same post', () => {
  const s = snap({ misses: [miss(23, { name: 'أشرف بن شرقي' })] })
  assert.deepEqual(run(s, s, { min: 25, ledger: [{ id: PEN, state: 'published', postId: '1_2', side: 'away', minute: 20 }] }).actions, [])
})

test('a second miss by the same side is a second post', () => {
  const s = snap({ misses: [miss(20), miss(40)] })
  const ledger = [{ id: PEN, state: 'published', postId: '1_2', side: 'away', minute: 20 }]
  assert.deepEqual(types(run(s, s, { min: 41, ledger })), [['penaltyMiss', `${PREFIX}-pen-a2-fb-feed`]])
})

test('a missed penalty is dated from the start of its half', () => {
  const s = snap({ misses: [miss(60)], halves: { first: at(0), second: at(65) } })
  assert.deepEqual(types(run(s, s, { min: 82 })), [['penaltyMiss', PEN]])
  assert.deepEqual(types(run(s, s, { min: 91 })), [['skip', PEN]])
})

test('a miss in first-half added time is not dated into the second half', () => {
  const s = snap({ misses: [miss(47)] })
  assert.deepEqual(types(run(s, s, { min: 48 })), [['penaltyMiss', PEN]])
})

// The page could not be read: that says nothing about whether the penalty was missed.
test('an unread second site neither posts nor takes back a miss', () => {
  const unread = snap({ misses: null })
  const ledger = [{ id: PEN, state: 'published', postId: '1_2', side: 'away', minute: 20 }]
  assert.deepEqual(run(unread, unread, { min: 25, ledger }).actions, [])
  assert.deepEqual(run(unread, snap({ misses: [miss(20)] }), { min: 22 }).actions, [])
})

test('a miss taken back after posting is corrected', () => {
  const ledger = [{ id: PEN, state: 'published', postId: '1_2', side: 'away', minute: 20 }]
  assert.deepEqual(types(run(snap(), snap(), { min: 25, ledger })), [['cancelIncident', PEN]])
})

/* ── half time ── */

const half = (over = {}) => snap({ isHalfTime: true, halfTimeAt: at(47), ...over })

test('half time is posted once, when two reads agree on the score', () => {
  assert.deepEqual(types(run(half(), half(), { min: 48 })), [['halfTime', HALF]])
  assert.deepEqual(run(snap(), half(), { min: 48 }).actions, [])
  assert.deepEqual(run(half({ homeScore: 0 }), half(), { min: 48 }).actions, [])
  assert.deepEqual(run(half(), half(), { min: 48, ledger: [{ id: HALF, state: 'published', postId: '1_3', homeScore: 1, awayScore: 0 }] }).actions, [])
})

test('a watcher that arrives late in the break does not post half time', () => {
  assert.deepEqual(types(run(half(), half(), { min: 58 })), [['skip', HALF]])
})

test('a goal typed in during the break corrects the half-time post', () => {
  const ledger = [{ id: HALF, state: 'published', postId: '1_3', homeScore: 0, awayScore: 0 }]
  const [action] = run(half(), half(), { min: 50, ledger }).actions
  assert.deepEqual([action.type, action.postId, action.homeScore], ['correctHalfTime', '1_3', 1])
})

// «-ht-» begins like a home goal's «-h1-». Counted as one, it turned the next goal's id into «-hNaN-».
test('a half-time post is not taken for a home goal', () => {
  const goal = { kind: 'goal', side: 'home', club: 'CRA', playerId: 9, name: 'زيزو', minute: "50'", at: at(66) }
  const s = { ...snap({ goals: [goal] }), endedAt: null }
  const { actions } = decide({ gameweek: 12, previous: s, current: s, ledger: [{ id: HALF, state: 'published', postId: '1_3' }], now: T0 + 67 * 60_000 })
  assert.deepEqual(actions.map((a) => [a.type, a.id]), [['goal', `${PREFIX}-h1-fb-feed`]])
})

/* ── line-ups ── */

const before = (lineups) => snap({ status: 'other', homeScore: 0, lineups, halves: { first: null, second: null } })

test('a big club and whoever plays it each get a line-up of their own, once, before kickoff', () => {
  const s = before({ home: eleven('محمد بسام'), away: eleven('محمد الشناوي') })
  const { actions } = run(s, s, { min: -60 })
  assert.deepEqual(actions.map((a) => [a.type, a.id, a.side]), [['lineup', `${PREFIX}-lineup-CRA-fb-feed`, 'home'], ['lineup', `${PREFIX}-lineup-AHL-fb-feed`, 'away']])
  const posted = ['CRA', 'AHL'].map((c) => ({ id: `${PREFIX}-lineup-${c}-fb-feed`, state: 'published' }))
  assert.deepEqual(run(s, s, { min: -60, ledger: posted }).actions, [])
})

test('any other match gets one card for both clubs, when both line-ups are in', () => {
  const small = (lineups) => ({ ...before(lineups), home: 'ENP', away: 'NBE' })
  const half = small({ home: eleven('رضا السيد'), away: null })
  assert.deepEqual(run(half, half, { min: -60 }).actions, [])
  const s = small({ home: eleven('رضا السيد'), away: eleven('البلعوطي') })
  const { actions } = run(s, s, { min: -60 })
  assert.deepEqual(actions.map((a) => [a.type, a.id]), [['lineupBoth', 'gw12-live-ENP-NBE-lineup-both-fb-feed']])
  assert.deepEqual(run(s, s, { min: -60, ledger: [{ id: 'gw12-live-ENP-NBE-lineup-both-fb-feed', state: 'published' }] }).actions, [])
})

test('a line-up still being changed waits until two reads agree', () => {
  const result = run(before({ home: null, away: eleven('شوبير') }), before({ home: null, away: eleven('محمد الشناوي') }), { min: -60 })
  assert.deepEqual(result, { actions: [], pending: true })
})

test('a line-up is never posted after kickoff', () => {
  const s = before({ home: null, away: eleven('محمد الشناوي') })
  assert.deepEqual(run(s, s, { min: 0 }).actions, [])
})

test('the first reading decides nothing', () => {
  assert.deepEqual(run(null, half({ reds: [red(30)] }), { min: 48 }), { actions: [], pending: true })
})

/* ── review, 2026-12-23: a wrong or repeated post is worse than a missed one ── */

const PEN1 = `${PREFIX}-pen-h1-fb-feed`
const PEN2 = `${PREFIX}-pen-h2-fb-feed`
const homeMiss = (minute, name) => miss(minute, { side: 'home', name })
const upMiss = (id, minute, name) => ({ id, state: 'published', postId: `1_${id}`, side: 'home', minute, name })

// B was confirmed first and took «-h2-»; A then got the same id, overwrote B's record, and B went out again and again.
test('a miss listed late does not take the number of one already posted', () => {
  const a = homeMiss(34, 'أحمد')
  const b = homeMiss(40, 'سمير')
  const first = run(snap({ misses: [b] }), snap({ misses: [a, b] }), { min: 41 })
  assert.deepEqual(types(first), [['penaltyMiss', PEN1]])
  const both = snap({ misses: [a, b] })
  assert.deepEqual(types(run(both, both, { min: 41, ledger: [upMiss(PEN1, 40, 'سمير')] })), [['penaltyMiss', PEN2]])
})

test('an incident typed in twice is one post', () => {
  const twice = snap({ reds: [red(20, { kind: 'secondYellow' }), red(20)], misses: [homeMiss(20, 'أحمد'), homeMiss(20, 'أحمد')] })
  assert.deepEqual(types(run(twice, twice, { min: 22 })), [['red', RED], ['penaltyMiss', PEN1]])
})

test('a red card whose name is being retyped is not taken back', () => {
  const up = [{ id: RED, state: 'published', postId: '1_1', side: 'home', at: at(30) }]
  for (const blank of [{ name: null }, { playerId: null }, { playerId: null, name: null }]) {
    const s = snap({ reds: [red(30, blank)] })
    assert.deepEqual(run(s, s, { min: 33, ledger: up }).actions, [], JSON.stringify(blank))
  }
})

test('a red card given to another man takes the first one back', () => {
  const s = snap({ reds: [red(30, { playerId: 777, name: 'سعد سمير' })] })
  const ledger = [{ id: RED, state: 'published', postId: '1_1', side: 'home', at: at(30) }]
  assert.deepEqual(types(run(s, s, { min: 33, ledger })), [['cancelIncident', RED], ['red', `${PREFIX}-red-777-fb-feed`]])
})

test('two misses close together never cancel each other', () => {
  const s = snap({ misses: [homeMiss(20, 'أحمد'), homeMiss(22, 'سمير')] })
  const ledger = [upMiss(PEN1, 20, 'أحمد'), upMiss(PEN2, 22, 'سمير')]
  assert.deepEqual(run(s, s, { min: 25, ledger }).actions, [])
})

test('a miss whose minute is corrected by a lot is known by its taker', () => {
  const s = snap({ misses: [homeMiss(33, 'أحمد')] })
  assert.deepEqual(run(s, s, { min: 34, ledger: [upMiss(PEN1, 25, 'أحمد')] }).actions, [])
})
