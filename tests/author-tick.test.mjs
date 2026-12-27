import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardsAreOwed, shouldStartAuthor } from '../publish/author-tick-plan.mjs'

const NOW = Date.parse('2026-12-20T08:00:00Z') // 10:00 AM Cairo, two hours before the noon post
const run = (minutesAgo, over = {}) => ({ createdAt: new Date(NOW - minutesAgo * 60_000).toISOString(), status: 'completed', conclusion: 'success', ...over })
const start = (runs, matches = []) => shouldStartAuthor({ runs, matches, now: NOW })

// 20 Dec 2026: the last run was at 7:56 AM and the next at 1:46 PM, so the noon post never existed.
test('an authoring pass GitHub skipped is started', () => {
  assert.equal(start([run(124)]), true)
  assert.equal(start([]), true)
})

// The noon post can be made from 8:00 AM and this tick begins at 10:00 AM, so a pass in the last two
// hours has already made it. Starting more than that only fills the queue the posts wait in.
test('nothing is started while a pass has worked in the last two hours', () => {
  assert.equal(start([run(20)]), false)
  assert.equal(start([run(119)]), false)
  assert.equal(start([run(121)]), true)
})

test('a pass that is running or waiting is enough, however old', () => {
  assert.equal(start([run(90, { status: 'in_progress', conclusion: '' })]), false)
  assert.equal(start([run(90, { status: 'queued', conclusion: '' })]), false)
})

// Waiting runs in the same group replace each other, so one that never ran does not count.
test('a cancelled pass does not count', () => {
  assert.equal(start([run(5, { conclusion: 'cancelled' }), run(150)]), true)
})

test('a failed pass is tried again after the hour, not every five minutes', () => {
  assert.equal(start([run(10, { conclusion: 'failure' }), run(300)]), false)
  assert.equal(start([run(60, { conclusion: 'failure' }), run(300)]), true)
})

// Both workflows share one queue: a pass started now would hold up the restart of a crashed watcher.
test('nothing is started while a match is on', () => {
  assert.equal(start([run(300)], [{ home: 'CRA', away: 'AHL' }]), false)
})

/* ── the end of a match night ── */

// 23 Dec 2026: a pass had just worked when the last match ended, so the results went up at 12:12 AM.
test('when tonight’s cards are owed, a pass from before the whistle is not enough', () => {
  const owed = (runs, matches = []) => shouldStartAuthor({ runs, matches, now: NOW, isOwed: true })
  assert.equal(owed([run(50)]), true)
  assert.equal(owed([run(5)]), false, 'the last one has only just finished')
  assert.equal(owed([run(50), run(1, { status: 'in_progress', conclusion: '' })]), false)
  assert.equal(owed([run(50)], [{ home: 'CRA', away: 'AHL' }]), false, 'a match is still on')
})

const match = (home, kickoffAt, status = 'FINISHED') => ({ gw: 13, home, away: 'X', kickoffAt, status })
const TONIGHT = [match('WDY', '2026-12-29T15:00:00Z'), match('ZED', '2026-12-29T18:00:00Z')]
const sent = (kind, scheduledFor = '2026-12-29T20:30:00Z') => ({ id: `gw13-d5-${kind}-fb-feed`, state: 'scheduled', scheduledFor })
const owes = (over = {}) => cardsAreOwed({ fixtures: TONIGHT, ledger: [], now: Date.parse('2026-12-29T20:05:00Z'), ...over })

test('the results and the table are owed once the last match of the night is over', () => {
  assert.equal(owes(), true)
  assert.equal(owes({ fixtures: [TONIGHT[0], match('ZED', '2026-12-29T18:00:00Z', 'LIVE')] }), false)
  assert.equal(owes({ ledger: [sent('results')] }), true, 'the table is still missing')
  assert.equal(owes({ ledger: [sent('results'), sent('leagueTable')] }), false)
  assert.equal(owes({ ledger: [sent('results', '2026-12-28T20:30:00Z'), sent('leagueTable', '2026-12-28T20:45:00Z')] }), true, 'those were last night’s')
})

test('a night with one match owes the table only: the match has its own card', () => {
  assert.equal(owes({ fixtures: [TONIGHT[1]], ledger: [sent('leagueTable')] }), false)
})

test('four hours after the last kickoff nothing is chased any more', () => {
  assert.equal(owes({ now: Date.parse('2026-12-29T22:01:00Z') }), false)
  assert.equal(owes({ fixtures: [] }), false)
})
