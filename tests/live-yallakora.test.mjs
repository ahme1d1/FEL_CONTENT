import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assistFor, pageReader, parsePage } from '../live/yallakora.mjs'

const page = (name) => readFileSync(new URL(`./fixtures/yallakora/${name}.html`, import.meta.url), 'utf8')
const listed = (id) => parsePage(page(`match-${id}`)).goals

/* Checked against our own API's final assists for GW12. */

test('goals come with who made them, first goal first, on the side they count for', () => {
  const m = parsePage(page('match-112164'))
  assert.deepEqual([m.home, m.away], ['MAS', 'GON'])
  assert.deepEqual(m.goals.map((g) => [g.minute, g.side, g.scorer, g.assist]), [
    [26, 'home', 'عمرو السعداوي', 'خير الدين طوال'],
    [34, 'home', 'علي سليمان', 'ياسين الملاح'],
    [51, 'home', 'علي سليمان', 'عبد الله الزياني'],
    [58, 'away', 'محمد رضا عطية', null],
    [64, 'away', 'رضا صلاح', 'مايكل إجيبمبا'],
    [69, 'home', 'صلاح محسن', null],
    [82, 'home', 'حسن علي', 'صلاح محسن'],
  ])
})

test('an own goal is listed for the side it counted for, with no assist', () => {
  assert.deepEqual(listed(112161).map((g) => [g.minute, g.side, g.assist]), [
    [57, 'away', 'محمد عبد البصير شرقية'], [78, 'home', null], [87, 'away', 'حامد عبدالله'],
  ])
})

test('a page with no teams on it is an error, not a match without assists', () => {
  assert.throws(() => parsePage('<html></html>'), /layout/)
})

/* The two sites are typed by different people: minutes and spellings differ. */
const goal = (over) => ({ kind: 'goal', side: 'away', name: 'رودولف مينساه', minute: "85'", ...over })

test('the assist is found by the goal’s place on its side when the spelling differs', () => {
  assert.deepEqual(assistFor({ goal: goal(), number: 1, listed: listed(112162) }), { listed: true, assist: 'محمد القط' })
  assert.deepEqual(assistFor({ goal: goal({ minute: "90+1'" }), number: 2, listed: listed(112162) }), { listed: true, assist: 'حازم ابو سنة' })
})

test('a goal the second site has not typed yet is not «no assist»', () => {
  assert.deepEqual(assistFor({ goal: goal({ minute: "93'" }), number: 3, listed: listed(112162) }), { listed: false, assist: null })
})

test('a goal minutes away from ours is not ours', () => {
  assert.deepEqual(assistFor({ goal: goal({ minute: "60'" }), number: 1, listed: listed(112162) }), { listed: false, assist: null })
})

test('the reader finds the match by its clubs and reads its page once per call', async () => {
  const asked = []
  const fetchFn = async (url) => {
    asked.push(url.replace('https://www.yallakora.com', ''))
    const id = url.match(/match\/(\d+)/)?.[1]
    return { ok: true, status: 200, text: async () => page(id ? `match-${id}` : 'day-2026-12-22') }
  }
  const read = pageReader({ fetchFn })
  const fixture = { home: 'NBE', away: 'QAN', kickoffAt: '2026-12-22T18:00:00Z' }
  assert.equal((await read(fixture)).goals.length, 4)
  const first = asked.length
  assert.equal(asked[0], '/matches-center?date=12/22/2026')
  await read(fixture)
  assert.equal(asked.length, first + 1)
})

/* ── missed penalties: FilGoal lists none, so this page is where they come from ── */

test('a missed penalty is read with its taker, side and minute', () => {
  assert.deepEqual(parsePage(page('match-112127')).misses, [{ minute: 67, side: 'away', name: 'احمد امين قفة' }])
  assert.deepEqual(parsePage(page('match-112129')).misses, [{ minute: 7, side: 'home', name: 'اشرف بنشرقي' }])
})

test('a missed penalty is not a goal, and a scored one is not a miss', () => {
  assert.equal(parsePage(page('match-112127')).goals.length, 2)
  assert.deepEqual(parsePage(page('match-112164')).misses, [])
})

// A page that lost its events says nothing. Read as «no misses», it would take back a true post.
test('a page listing no events at all says nothing about misses', () => {
  const html = page('match-112127').replace(/<li[\s\S]*<\/li>/, '')
  assert.deepEqual([parsePage(html).goals, parsePage(html).misses], [[], null])
})

test('one deadline covers everything a call reads, however many pages', async () => {
  const signals = new Set()
  const fetchFn = async (url, { signal }) => {
    signals.add(signal)
    const id = url.match(/match\/(\d+)/)?.[1]
    return { ok: true, status: 200, text: async () => page(id ? `match-${id}` : 'day-2026-12-22') }
  }
  await pageReader({ fetchFn })({ home: 'NBE', away: 'QAN', kickoffAt: '2026-12-22T18:00:00Z' })
  assert.equal(signals.size, 1)
})
