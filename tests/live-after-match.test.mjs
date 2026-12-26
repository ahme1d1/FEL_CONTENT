import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bonusCaption, bonusCard } from '../build/author/cards-v2-bonus.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'
import { bonusId, matchesForBonus, postBonus } from '../live/after-match-plan.mjs'

const ctx = { crest: (c) => `crest:${c}`, shirt: () => null, photo: (u) => u, cutout: (u) => `cut:${u}`, full: () => null, appShot: (n) => n }
const fixture = (over = {}) => ({ id: 'f1', gw: 13, home: 'CRA', away: 'AHL', homeClub: { short: 'سيراميكا' }, awayClub: { short: 'الأهلي' }, kickoffAt: '2026-12-27T18:00:00Z', status: 'FINISHED', homeScore: 2, awayScore: 2, ...over })
const at = (iso) => Date.parse(iso)
const due = (now, over = {}, ledger = []) => matchesForBonus({ fixtures: [fixture(over)], ledger, now: at(now) }).length

/* ── when ── */

test('the bonus goes out about 15 minutes after the whistle, once the first pull is in', () => {
  assert.equal(due('2026-12-27T20:11:00Z'), 0)
  assert.equal(due('2026-12-27T20:12:00Z'), 1)
})

test('nothing goes out between 1:00 AM and noon in Cairo; noon picks it up', () => {
  assert.equal(due('2026-12-27T22:59:00Z'), 1, '12:59 AM')
  assert.equal(due('2026-12-27T23:00:00Z'), 0, '1:00 AM')
  assert.equal(due('2026-12-28T09:59:00Z'), 0, '11:59 AM')
  assert.equal(due('2026-12-28T10:00:00Z'), 1, 'noon')
})

test('it is old news after 2:00 PM the next day', () => {
  assert.equal(due('2026-12-28T11:59:00Z'), 1)
  assert.equal(due('2026-12-28T12:00:00Z'), 0)
})

test('a postponed match, and one with no result yet, have no bonus', () => {
  assert.equal(due('2026-12-27T21:00:00Z', { status: 'POSTPONED' }), 0)
  assert.equal(due('2026-12-27T21:00:00Z', { status: 'LIVE' }), 0)
})

test('once in the record, in any state, it is never sent again', () => {
  for (const state of ['published', 'claimed', 'unconfirmed', 'failed']) {
    assert.equal(due('2026-12-27T21:00:00Z', {}, [{ id: bonusId(fixture()), state }]), 0, state)
  }
  assert.equal(due('2026-12-27T21:00:00Z', {}, [{ id: 'gw13-live-CRA-AHL-ft-fb-feed', state: 'published' }]), 1, 'the result card is another post')
})

/* ── what ── */

const PLAYERS = [
  { id: 9, name: 'أشرف بنشرقي', club: 'AHL', clubShort: 'الأهلي', photoUrl: 'https://x/players/9.jpg' },
  { id: 20, name: 'نيتس جراديشار', club: 'CRA', photoUrl: null },
]
const EVENTS = [
  { id: 30, name: 'حسين الشحات', club: 'AHL', bonus: 1, bps: 30 },
  { id: 20, name: 'نيتس', club: 'CRA', bonus: 2, bps: 40 },
  { id: 9, name: 'أشرف', club: 'AHL', bonus: 3, bps: 52 },
  { id: 41, name: 'لاعب', club: 'CRA', bonus: 0, bps: 12 },
]

test('only the men who took bonus are on the card, most first, in our own spelling', () => {
  const c = bonusCard({ fixture: fixture(), events: EVENTS, players: PLAYERS })
  assert.equal(c.card, 'V2_BONUS')
  assert.deepEqual(c.data.men.map((m) => [m.name, m.bonus]), [['أشرف بنشرقي', 3], ['نيتس جراديشار', 2], ['حسين الشحات', 1]])
  assert.equal(c.data.men[0].photo, 'https://x/players/9.jpg')
  const html = renderCardHtml(c.card, c.data, ctx)
  for (const word of ['نقاط إضافية', '+3', '+2', '+1', 'سيراميكا', 'الأهلي']) assert.ok(html.includes(word), word)
  assert.doesNotMatch(html, /undefined|NaN/)
})

test('a tie puts every man on the card', () => {
  const tie = [['أ', 3, 50], ['ب', 3, 50], ['ج', 1, 40], ['د', 1, 40]].map(([name, bonus, bps], i) => ({ id: 100 + i, name, club: 'AHL', bonus, bps }))
  assert.deepEqual(bonusCard({ fixture: fixture(), events: tie, players: [] }).data.men.map((m) => m.bonus), [3, 3, 1, 1])
})

test('no bonus in the stats yet is a wait, not an empty card', () => {
  assert.throws(() => bonusCard({ fixture: fixture(), events: EVENTS.map((e) => ({ ...e, bonus: 0 })), players: PLAYERS }), /no bonus/)
})

test('the caption says the bonus is in and to check the team, and never the banned word', () => {
  const text = bonusCaption({ fixture: fixture() })
  assert.match(text, /النقاط الإضافية نزلت/)
  assert.match(text, /فريقك/)
  assert.doesNotMatch(text, /بونص/)
})

/* ── sending ── */

function desk({ events = EVENTS } = {}) {
  const book = []; const sent = []; const told = []
  return {
    book, sent, told,
    deps: {
      ledger: { read: () => book, append: (r) => { book.push(r); return r }, save: async () => {} },
      render: async () => Buffer.from('jpg'), publish: async (p) => { sent.push(p); return { postId: 'p1', remoteId: 'r1' } },
      eventsOf: async () => events, players: PLAYERS, clock: { now: () => at('2026-12-27T21:00:00Z') }, log: () => {}, notify: async (m) => told.push(m.text),
    },
  }
}

test('a match is claimed, sent once and recorded', async () => {
  const d = desk()
  await postBonus({ fixtures: [fixture()], deps: d.deps })
  await postBonus({ fixtures: [fixture()], deps: d.deps })
  assert.equal(d.sent.length, 1)
  assert.deepEqual(d.book.map((r) => r.state), ['claimed', 'published'])
  assert.equal(d.book.at(-1).kind, 'bonus')
})

test('stats that are not in yet send nothing and leave no record, so the next run tries again', async () => {
  const d = desk({ events: [] })
  await postBonus({ fixtures: [fixture()], deps: d.deps })
  assert.deepEqual([d.sent.length, d.book.length], [0, 0])
})

test('one match with trouble does not cost the next one its card', async () => {
  const d = desk()
  const eventsOf = async (id) => { if (id === 'bad') throw new Error('API down'); return EVENTS }
  await postBonus({ fixtures: [fixture({ id: 'bad', home: 'ZAM', away: 'PYR' }), fixture()], deps: { ...d.deps, eventsOf } })
  assert.equal(d.sent.length, 1)
})

test('a man with no cut-out gets his club’s shirt, never an empty space', () => {
  const c = bonusCard({ fixture: fixture(), events: EVENTS, players: PLAYERS })
  const html = renderCardHtml(c.card, c.data, { ...ctx, cutout: () => null })
  assert.equal((html.match(/clip-path="url\(#s/g) ?? []).length, 3, 'three men, three shirts')
})
