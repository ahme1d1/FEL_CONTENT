import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decide, isLocked, newsText, returns } from '../availability/rule.mjs'

const NOW = Date.parse('2027-01-02T12:00:00Z')
const fx = (id, gw, home, away, kickoffAt, status = 'SCHEDULED') => ({ id, gw, home, away, kickoffAt, status })
const FIXTURES = [
  fx('z13', 13, 'PYR', 'ZAM', '2026-12-27T18:00:00Z', 'FINISHED'),
  fx('z14', 14, 'ZAM', 'WDY', '2027-01-04T18:00:00Z'), fx('z15', 15, 'ZED', 'ZAM', '2027-01-27T18:00:00Z'), fx('z16', 16, 'ZAM', 'MOD', '2027-01-31T15:00:00Z'),
]
const PLAYERS = [{ id: 13, name: 'محمود الونش', club: 'ZAM', sel: 23, newsStatus: 'AVAILABLE' }, { id: 260, name: 'شيكو بانزا', club: 'ZAM', sel: 12, newsStatus: 'SUSPENDED' }, { id: 7, name: 'أحمد فتوح', club: 'ZAM', sel: 5, newsStatus: 'INJURED' }]
const claim = (over = {}) => ({ playerId: 13, club: 'ZAM', state: 'injured', site: 'FilGoal', url: 'https://f/1', at: '2027-01-02T09:00:00Z', isOfficial: false, isLong: false, ...over })
const other = (over = {}) => claim({ site: 'Yallakora', url: 'https://y/1', at: '2027-01-02T10:00:00Z', ...over })
const run = (claims, over = {}) => decide({ claims, players: PLAYERS, fixtures: FIXTURES, now: NOW, ...over })

test('one site is not enough, and two that agree are', () => {
  const one = run([claim()])
  assert.deepEqual([one.changes.length, one.waiting.length], [0, 1])
  const [change] = run([claim({ injury: 'مزق عضلي' }), other()]).changes
  assert.deepEqual([change.newsStatus, change.news, change.sources], ['INJURED', 'مزق عضلي.', ['https://f/1', 'https://y/1']])
})

test('the club’s own word is enough, until something newer says otherwise', () => {
  assert.equal(run([claim({ isOfficial: true })]).changes.length, 1)
  assert.equal(run([claim({ isOfficial: true }), other({ state: 'back' })]).changes.length, 0)
})

test('sites that disagree change nothing and are reported', () => {
  const r = run([claim(), other({ state: 'back' })])
  assert.deepEqual([r.changes.length, r.disagreements.length], [0, 1])
  assert.deepEqual(r.disagreements[0].said.toSorted(), ['FilGoal: injured', 'Yallakora: back'])
})

test('a site is judged by the last thing it said, and old news is no news', () => {
  assert.equal(run([claim({ state: 'back', at: '2027-01-01T09:00:00Z' }), claim(), other()]).changes.length, 1)
  assert.equal(run([claim({ at: '2026-12-26T09:00:00Z' }), other()]).changes.length, 0)
})

test('what the app says already is not said again', () => {
  assert.equal(run([claim({ playerId: 7 }), other({ playerId: 7 })]).changes.length, 0)
  assert.equal(run([claim({ playerId: 260, state: 'suspended' }), other({ playerId: 260, state: 'suspended' })]).changes.length, 0)
})

test('an injured man both sites have back is available; a banned man waits for his matches', () => {
  const back = (playerId) => run([claim({ playerId, state: 'back' }), other({ playerId, state: 'back' })]).changes
  assert.deepEqual(back(7).map((c) => [c.newsStatus, c.news]), [['AVAILABLE', null]])
  assert.deepEqual(back(260), [])
})

test('a ban runs to its last match', () => {
  const ban = (matches, cause) => run([claim({ state: 'suspended', matches, cause, isOfficial: true })]).changes[0]
  assert.deepEqual([ban(1, 'third_yellow').until, ban(1, 'third_yellow').news], ['z14', 'موقوف ماتش واحد بسبب الإنذار التالت.'])
  assert.deepEqual([ban(3, 'red').until, ban(3, 'red').news], ['z16', 'موقوف 3 ماتشات بعد الطرد.'])
  assert.equal(ban(null, 'third_yellow').news, 'موقوف ماتش واحد بسبب الإنذار التالت.')
})

test('once the round is locked only what lasts beyond it is worth an alert', () => {
  const locked = Date.parse('2027-01-04T17:30:00Z')
  assert.equal(isLocked(14, FIXTURES, locked), true)
  assert.equal(isLocked(14, FIXTURES, NOW), false)
  const at = '2027-01-04T17:00:00Z'
  const late = (over) => run([claim({ at, ...over }), other({ at, ...over })], { now: locked }).changes.length
  assert.equal(late({}), 0)
  assert.equal(late({ injury: 'الرباط الصليبي' }), 1)
  assert.equal(late({ state: 'suspended', matches: 1 }), 0)
  assert.equal(late({ state: 'suspended', matches: 3 }), 1)
})

test('the words managers read are ours', () => {
  assert.equal(newsText({ state: 'injured', injury: 'الرباط الصليبي' }), 'إصابة في الرباط الصليبي.')
  assert.equal(newsText({ state: 'injured' }), 'مصاب، ومش هيلحق الماتش الجاي.')
  assert.equal(newsText({ state: 'suspended', matches: null, cause: null }), 'موقوف.')
})

test('a served ban and a man who has played since bring players back, once', () => {
  const input = {
    bans: [{ playerId: 260, until: 'z13' }, { playerId: 13, until: 'z13' }],
    injuries: [{ playerId: 7, since: '2026-12-20T00:00:00Z' }],
    appearances: [{ playerId: 7, kickoffAt: '2026-12-27T18:00:00Z', url: 'https://x/z13' }],
    players: PLAYERS, fixtures: FIXTURES,
  }
  assert.deepEqual(returns(input).map((c) => [c.playerId, c.why]), [[260, 'served'], [7, 'played']])
  assert.deepEqual(returns({ ...input, bans: [{ playerId: 260, until: 'z14' }], appearances: [] }), [])
})
