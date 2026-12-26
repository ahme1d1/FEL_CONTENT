import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planTick } from '../live/tick-plan.mjs'

const running = (title, id = 1) => ({ databaseId: id, status: 'in_progress', displayTitle: title })
const matches = ['CRA-AHL']

test('a match with no watcher starts one in the mode the switch says', () => {
  assert.deepEqual(planTick({ mode: 'on', matches, runs: [] }), { cancel: [], start: 'on' })
  assert.deepEqual(planTick({ mode: 'dry', matches, runs: [] }), { cancel: [], start: 'dry' })
})

test('no match, or a watcher already on it, starts nothing', () => {
  assert.deepEqual(planTick({ mode: 'on', matches: [], runs: [] }), { cancel: [], start: null })
  assert.deepEqual(planTick({ mode: 'on', matches, runs: [running('Live on')] }), { cancel: [], start: null })
  assert.deepEqual(planTick({ mode: 'on', matches, runs: [{ ...running('Live on'), status: 'queued' }] }), { cancel: [], start: null })
})

test('a finished run does not count as a watcher', () => {
  assert.equal(planTick({ mode: 'on', matches, runs: [{ ...running('Live on'), status: 'completed' }] }).start, 'on')
})

// Off has to mean off: a watcher runs for hours and would otherwise keep posting.
test('switching off stops the running watcher', () => {
  for (const mode of ['off', '', undefined]) {
    assert.deepEqual(planTick({ mode, matches, runs: [running('Live on', 7)] }), { cancel: [7], start: null })
  }
})

test('changing the mode replaces the watcher that is running in the other one', () => {
  assert.deepEqual(planTick({ mode: 'on', matches, runs: [running('Live dry', 9)] }), { cancel: [9], start: 'on' })
  assert.deepEqual(planTick({ mode: 'dry', matches, runs: [running('Live on', 9)] }), { cancel: [9], start: 'dry' })
})

test('the bonus job is told apart from the watcher by its name', () => {
  assert.equal(planTick({ mode: 'on', matches, runs: [running('Bonus on')], job: 'Bonus' }).start, null)
  assert.equal(planTick({ mode: 'on', matches, runs: [], job: 'Bonus' }).start, 'on')
})
