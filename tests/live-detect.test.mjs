import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decide } from '../live/detect.mjs'

const T0 = Date.parse('2026-12-24T18:00:00Z')
const at = (min) => new Date(T0 + min * 60_000).toISOString()

const goal = (min, name, side = 'home', over = {}) => ({
  kind: 'goal', side, club: side === 'home' ? 'CRA' : 'AHL', playerId: name.length * 7, name, minute: `${min}'`, at: at(min), ...over,
})
const snap = (goals, over = {}) => ({
  filgoalId: 375978, home: 'CRA', away: 'AHL', status: 'live', endedAt: null,
  homeScore: goals.filter((g) => g.side === 'home').length,
  awayScore: goals.filter((g) => g.side === 'away').length,
  goals, ...over,
})
const run = (previous, current, { ledger = [], min = 0 } = {}) =>
  decide({ gameweek: 12, previous, current, ledger, now: T0 + min * 60_000 })
const published = (id, g, extra = {}) => ({ id, state: 'published', postId: `1_${id}`, scorer: { playerId: g.playerId, kind: g.kind }, at: g.at, ...extra })
const H1 = 'gw12-live-CRA-AHL-h1-fb-feed'
const FT = 'gw12-live-CRA-AHL-ft-fb-feed'

test('a goal seen in two reads in a row is posted once', () => {
  const g = goal(10, 'زيزو')
  const { actions } = run(snap([g]), snap([g]), { min: 11 })
  assert.deepEqual(actions.map((a) => [a.type, a.id, a.homeScore, a.awayScore]), [['goal', H1, 1, 0]])
  assert.deepEqual(run(snap([g]), snap([g]), { min: 11, ledger: [published(H1, g)] }).actions, [])
})

test('a goal seen once waits for the next read, and asks for that read soon', () => {
  const g = goal(10, 'زيزو')
  const { actions, pending } = run(snap([]), snap([g]), { min: 11 })
  assert.deepEqual(actions, [])
  assert.equal(pending, true)
  assert.equal(run(snap([]), snap([]), { min: 11 }).pending, false)
})

test('a goal whose scorer changed between reads waits until the name settles', () => {
  assert.deepEqual(run(snap([goal(10, 'زيزو')]), snap([goal(10, 'عاشور')]), { min: 11 }).actions, [])
})

test('a goal with no scorer named yet waits for the name', () => {
  const s = snap([goal(10, '', 'home', { name: null, playerId: null })])
  assert.deepEqual(run(s, s, { min: 11 }).actions, [])
})

test('a goal is held while the goals and the score disagree', () => {
  const g = goal(10, 'زيزو')
  const s = snap([g], { homeScore: 0 })
  assert.deepEqual(run(s, s, { min: 11 }).actions, [])
})

test('two quick goals become two posts, each with the score at that moment', () => {
  const s = snap([goal(10, 'زيزو'), goal(11, 'عاشور', 'away')])
  assert.deepEqual(run(s, s, { min: 12 }).actions.map((a) => [a.id, a.homeScore, a.awayScore]), [
    [H1, 1, 0],
    ['gw12-live-CRA-AHL-a1-fb-feed', 1, 1],
  ])
})

// A restarted watcher must not replay the first half.
test('a goal more than ten minutes old is skipped, and said so', () => {
  const s = snap([goal(10, 'زيزو')])
  assert.deepEqual(run(s, s, { min: 25 }).actions.map((a) => [a.type, a.id]), [['skip', H1]])
})

// `claimed` means we do not know whether Facebook took it. A miss beats a duplicate.
test('a claimed goal is never sent again', () => {
  const s = snap([goal(10, 'زيزو')])
  assert.deepEqual(run(s, s, { min: 11, ledger: [{ ...published(H1, s.goals[0]), state: 'claimed', postId: undefined }] }).actions, [])
})

test('a goal that disappears after posting is cancelled once', () => {
  const g = goal(10, 'زيزو')
  const { actions } = run(snap([]), snap([]), { min: 13, ledger: [published(H1, g)] })
  assert.deepEqual(actions.map((a) => [a.type, a.id, a.postId]), [['cancel', H1, `1_${H1}`]])
  const after = [published(H1, g), { id: H1, state: 'cancelled' }]
  assert.deepEqual(run(snap([]), snap([]), { min: 14, ledger: after }).actions, [])
})

test('the next goal after a cancelled one gets its own post', () => {
  const ledger = [published(H1, goal(10, 'زيزو')), { id: H1, state: 'cancelled' }]
  const s = snap([goal(30, 'عاشور')])
  assert.deepEqual(run(s, s, { min: 31, ledger }).actions.map((a) => [a.type, a.id]), [['goal', 'gw12-live-CRA-AHL-h2-fb-feed']])
})

test('a scorer corrected after posting changes that post, not a second one', () => {
  const s = snap([goal(10, 'عاشور')])
  const ledger = [published(H1, goal(10, 'زيزو'))]
  const { actions } = run(s, s, { min: 13, ledger })
  assert.deepEqual(actions.map((a) => [a.type, a.id, a.goal.name]), [['correct', H1, 'عاشور']])
  const after = [...ledger, { id: H1, state: 'corrected', scorer: { playerId: s.goals[0].playerId, kind: 'goal' }, at: s.goals[0].at }]
  assert.deepEqual(run(s, s, { min: 14, ledger: after }).actions, [])
})

test('full time is posted once both reads say finished', () => {
  const g = goal(10, 'زيزو')
  const done = snap([g], { status: 'finished', endedAt: at(110) })
  const ledger = [published(H1, g)]
  assert.deepEqual(run(snap([g]), done, { min: 111, ledger }).actions, [])
  const { actions } = run(done, done, { min: 111, ledger })
  assert.deepEqual(actions.map((a) => [a.type, a.id, a.withScorers]), [['fullTime', FT, true]])
  assert.deepEqual(run(done, done, { min: 111, ledger: [...ledger, { id: FT, state: 'published', homeScore: 1, awayScore: 0 }] }).actions, [])
})

test('a last-minute goal goes out before the full-time card', () => {
  const done = snap([goal(93, 'زيزو')], { status: 'finished', endedAt: at(95) })
  assert.deepEqual(run(done, done, { min: 96 }).actions.map((a) => a.type), ['goal', 'fullTime'])
})

test('full time waits three minutes for the scorers, then goes without them', () => {
  const done = snap([], { homeScore: 1, status: 'finished', endedAt: at(95) })
  assert.deepEqual(run(done, done, { min: 97 }).actions, [])
  assert.deepEqual(run(done, done, { min: 99 }).actions.map((a) => [a.type, a.withScorers]), [['fullTime', false]])
})

test('full time more than an hour late is skipped', () => {
  const done = snap([], { status: 'finished', endedAt: at(95) })
  assert.deepEqual(run(done, done, { min: 170 }).actions.map((a) => [a.type, a.id]), [['skip', FT]])
})

test('nothing happens on the first read of a match', () => {
  assert.deepEqual(run(null, snap([goal(10, 'زيزو')]), { min: 11 }).actions, [])
})

/* ── what FilGoal's editors and the VAR do to a list of goals (review, 2026-12-23) ── */

test('a goal given back after a VAR check restores its own post, never a second one', () => {
  const g = goal(10, 'زيزو')
  const s = snap([g])
  const ledger = [published(H1, g), { id: H1, state: 'cancelled' }]
  assert.deepEqual(run(s, s, { min: 14, ledger }).actions.map((a) => [a.type, a.id, a.postId]), [['restore', H1, `1_${H1}`]])
  assert.deepEqual(run(s, s, { min: 15, ledger: [...ledger, { id: H1, state: 'restored', scorer: { playerId: g.playerId, kind: 'goal' }, at: g.at }] }).actions, [])
})

test('the earlier of two goals disallowed cancels that post and leaves the other alone', () => {
  const [a, b] = [goal(10, 'زيزو'), goal(20, 'عاشور')]
  const ledger = [published(H1, a), published('gw12-live-CRA-AHL-h2-fb-feed', b)]
  const s = snap([b])
  assert.deepEqual(run(s, s, { min: 23, ledger }).actions.map((x) => [x.type, x.id]), [['cancel', H1]])
})

test('goals listed in another order, or a minute edited, change nothing', () => {
  const [a, b] = [goal(20, 'زيزو'), goal(21, 'عاشور')]
  const ledger = [published(H1, a), published('gw12-live-CRA-AHL-h2-fb-feed', b)]
  const swapped = snap([goal(20, 'عاشور'), goal(21, 'زيزو')])
  assert.deepEqual(run(swapped, swapped, { min: 23, ledger }).actions, [])
})

test('a man who scores again soon after gets a second post', () => {
  const [a, b] = [goal(20, 'زيزو'), goal(22, 'زيزو')]
  const s = snap([a, b])
  assert.deepEqual(run(s, s, { min: 23, ledger: [published(H1, a)] }).actions.map((x) => [x.type, x.id, x.number]), [['goal', 'gw12-live-CRA-AHL-h2-fb-feed', 2]])
})

test('the same man scoring three minutes after a disallowed goal is a new goal', () => {
  const s = snap([goal(13, 'زيزو')])
  const ledger = [published(H1, goal(10, 'زيزو')), { id: H1, state: 'cancelled' }]
  assert.deepEqual(run(s, s, { min: 14, ledger }).actions.map((x) => [x.type, x.id]), [['goal', 'gw12-live-CRA-AHL-h2-fb-feed']])
})

test('a posted goal whose name is briefly blank is left alone', () => {
  const s = snap([goal(10, '', 'home', { name: null, playerId: null })])
  assert.deepEqual(run(s, s, { min: 12, ledger: [published(H1, goal(10, 'زيزو'))] }).actions, [])
})

test('full time with an unnamed goal goes out without scorers', () => {
  const done = snap([goal(90, '', 'home', { name: null, playerId: null })], { status: 'finished', endedAt: at(95) })
  assert.deepEqual(run(done, done, { min: 97 }).actions, [])
  assert.deepEqual(run(done, done, { min: 99 }).actions.map((a) => [a.type, a.withScorers]), [['fullTime', false]])
})

test('it says when the goals listed are not the goals scored', () => {
  const good = snap([goal(10, 'زيزو')])
  assert.equal(run(good, good, { min: 11 }).complete, true)
  assert.equal(run(good, snap([goal(10, 'زيزو')], { homeScore: 2 }), { min: 11 }).complete, false)
  assert.equal(run(good, snap([goal(10, '', 'home', { name: null, playerId: null })]), { min: 11 }).complete, false)
})

test('a final score changed after the result card asks for that card to be corrected', () => {
  const done = snap([goal(10, 'زيزو')], { status: 'finished', endedAt: at(95) })
  const ledger = [published(H1, goal(10, 'زيزو')), { id: FT, state: 'published', postId: '1_ft', homeScore: 2, awayScore: 0 }]
  assert.deepEqual(run(done, done, { min: 98, ledger }).actions.map((a) => [a.type, a.id, a.postId, a.homeScore]), [['correctResult', FT, '1_ft', 1]])
})

test('a goal first listed after the result card is not posted behind it', () => {
  const done = snap([goal(94, 'زيزو')], { status: 'finished', endedAt: at(95) })
  const ledger = [{ id: FT, state: 'published', postId: '1_ft', homeScore: 1, awayScore: 0 }]
  assert.deepEqual(run(done, done, { min: 98, ledger }).actions, [])
})
