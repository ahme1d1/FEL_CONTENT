import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isQuietMoment, matchesToWatch, publishedFullTimes } from '../live/schedule.mjs'

const fx = (home, away, kickoffAt, status = 'SCHEDULED') => ({ gw: 12, home, away, kickoffAt, status })
const evening = [fx('ITT', 'ZED', '2026-12-24T15:00:00Z'), fx('CRA', 'AHL', '2026-12-24T18:00:00Z'), fx('PTJ', 'MOD', '2026-12-24T18:00:00Z')]
const watching = (iso, ledger = [], fixtures = evening) => matchesToWatch({ fixtures, ledger, now: Date.parse(iso) }).map((f) => f.home)

test('a match is watched from fifteen minutes before kickoff', () => {
  assert.deepEqual(watching('2026-12-24T14:44:00Z'), [])
  assert.deepEqual(watching('2026-12-24T14:45:00Z'), ['ITT'])
  assert.deepEqual(watching('2026-12-24T17:44:00Z'), ['ITT', 'CRA'])
  assert.deepEqual(watching('2026-12-24T17:45:00Z'), ['ITT', 'CRA', 'PTJ'])
})

// CRA-AHL: Ahly's line-up gets a card, and it comes out about an hour before kickoff.
test('a match whose line-up gets a card is watched from ninety minutes before', () => {
  assert.deepEqual(watching('2026-12-24T16:29:00Z'), ['ITT'])
  assert.deepEqual(watching('2026-12-24T16:30:00Z'), ['ITT', 'CRA'])
})

test('a match whose full time was dealt with is left alone', () => {
  for (const state of ['published', 'skipped', 'failed', 'claimed']) {
    assert.deepEqual(watching('2026-12-24T17:50:00Z', [{ id: 'gw12-live-ITT-ZED-ft-fb-feed', state }]), ['CRA', 'PTJ'], state)
  }
})

test('a match that never ends is given up on after three and a half hours', () => {
  assert.deepEqual(watching('2026-12-24T18:31:00Z'), ['CRA', 'PTJ'])
})

test('a quiet moment is one with nothing in play and no kickoff within ten minutes', () => {
  const quiet = (iso) => isQuietMoment({ active: [evening[1]], now: Date.parse(iso) })
  assert.equal(quiet('2026-12-24T17:15:00Z'), true)
  assert.equal(quiet('2026-12-24T17:51:00Z'), false)
  assert.equal(quiet('2026-12-24T18:30:00Z'), false)
  assert.equal(isQuietMoment({ active: evening, now: Date.parse('2026-12-24T17:05:00Z') }), false)
})

test('a postponed match is not watched', () => {
  assert.deepEqual(watching('2026-12-24T15:10:00Z', [], [fx('ITT', 'ZED', '2026-12-24T15:00:00Z', 'POSTPONED')]), [])
})

// Our API marks the match finished only after its own sync; the full-time card may still be owed.
test('our own FINISHED does not stop the watch', () => {
  assert.deepEqual(watching('2026-12-24T17:12:00Z', [], [fx('ITT', 'ZED', '2026-12-24T15:00:00Z', 'FINISHED')]), ['ITT'])
})

test('only a published full-time card counts as a result already posted', () => {
  const ledger = [
    { id: 'gw12-live-ITT-ZED-ft-fb-feed', state: 'claimed' },
    { id: 'gw12-live-ITT-ZED-ft-fb-feed', state: 'published' },
    { id: 'gw12-live-CRA-AHL-ft-fb-feed', state: 'claimed' },
    { id: 'gw12-live-PTJ-MOD-ft-fb-feed', state: 'skipped' },
  ]
  assert.deepEqual(publishedFullTimes({ fixtures: evening, ledger }).map((f) => f.home), ['ITT'])
})

test('a match is followed for ten minutes after its result card, when asked', () => {
  const ledger = [{ id: 'gw12-live-ITT-ZED-ft-fb-feed', state: 'published', ts: '2026-12-24T17:00:00Z' }]
  const homes = (iso, over) => matchesToWatch({ fixtures: [evening[0]], ledger, now: Date.parse(iso), ...over }).map((f) => f.home)
  assert.deepEqual(homes('2026-12-24T17:09:00Z', { followUp: true }), ['ITT'])
  assert.deepEqual(homes('2026-12-24T17:11:00Z', { followUp: true }), [])
  assert.deepEqual(homes('2026-12-24T17:09:00Z'), [])
})
