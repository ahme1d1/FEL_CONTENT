import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldStartAuthor } from '../publish/author-tick-plan.mjs'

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
