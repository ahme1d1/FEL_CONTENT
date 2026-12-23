import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reopening } from '../live/renderer.mjs'

test('a browser that died is replaced on the next card', async () => {
  const made = []
  const create = async () => {
    const n = made.length + 1
    const browser = { closed: false, draw: async () => { if (n === 1) throw new Error('Target closed'); return `card from ${n}` }, close: async () => { browser.closed = true } }
    made.push(browser)
    return browser
  }
  const r = reopening(create)
  await assert.rejects(() => r.draw({}), /Target closed/)
  assert.equal(made[0].closed, true)
  assert.equal(await r.draw({}), 'card from 2')
  assert.equal(await r.draw({}), 'card from 2')
  assert.equal(made.length, 2)
  await r.close()
  assert.equal(made[1].closed, true)
})
