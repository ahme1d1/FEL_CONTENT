import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appWriter } from '../availability/app.mjs'
import { shouldLook } from '../availability/tick-plan.mjs'

const NOON = Date.parse('2027-01-02T10:00:00Z')
const run = (minutesAgo, status = 'completed') => ({ status, createdAt: new Date(NOON - minutesAgo * 60_000).toISOString() })

test('one look every half hour, from 10:00 AM, only when switched on', () => {
  assert.equal(shouldLook({ mode: 'on', runs: [], now: NOON }), true)
  assert.equal(shouldLook({ mode: 'dry', runs: [run(30)], now: NOON }), true)
  assert.equal(shouldLook({ mode: 'on', runs: [run(20)], now: NOON }), false)
  assert.equal(shouldLook({ mode: 'on', runs: [run(60, 'in_progress')], now: NOON }), false)
  assert.equal(shouldLook({ mode: '', runs: [], now: NOON }), false)
  assert.equal(shouldLook({ mode: 'on', runs: [], now: Date.parse('2027-01-02T07:59:00Z') }), false, '9:59 AM')
})

test('the key goes in a header and never in an address or an error', async () => {
  const calls = []
  const app = (ok) => appWriter({ base: 'https://api', key: 'SECRET', fetchFn: async (url, init) => { calls.push([url, init]); return { ok, status: ok ? 200 : 401, json: async () => ({ success: ok, error: ok ? null : 'UNAUTHORIZED', data: { id: 1 } }) } } })
  assert.deepEqual(await app(true).setNews({ playerId: 1 }), { id: 1 })
  assert.equal(calls[0][1].headers['x-availability-key'], 'SECRET')
  assert.ok(!calls[0][0].includes('SECRET'))
  await assert.rejects(app(false).setNews({ playerId: 1 }), (err) => /UNAUTHORIZED/.test(err.message) && !err.message.includes('SECRET'))
  assert.throws(() => appWriter({ base: 'x', key: '' }), /AVAILABILITY_KEY/)
})
