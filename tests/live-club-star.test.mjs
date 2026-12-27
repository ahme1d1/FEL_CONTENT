import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'
import { readyClubStar, starsDue } from '../live/club-star.mjs'

const SHORT = { PYR: 'بيراميدز', ZAM: 'الزمالك', ENP: 'إنبي', NBE: 'البنك' }
const fx = (home, away, over = {}) => ({ id: home, gw: 13, home, away, kickoffAt: '2026-12-27T18:00:00Z', status: 'FINISHED', homeClub: { short: SHORT[home] }, awayClub: { short: SHORT[away] }, ...over })
const BIG = fx('PYR', 'ZAM')
const bonus = (ts = '2026-12-27T20:15:00Z', state = 'published') => ({ id: 'gw13-live-PYR-ZAM-bonus-fb-feed', state, ts })
const at = (iso) => Date.parse(iso)
const due = (now, ledger, fixtures = [BIG]) => starsDue({ fixtures, ledger, now: at(now) }).map((s) => s.id)

const STAR = 'gw13-live-PYR-ZAM-star-fb-feed'

test('the star follows the bonus card by some minutes, never before it', () => {
  assert.deepEqual(due('2026-12-27T20:22:00Z', [bonus()]), [])
  assert.deepEqual(due('2026-12-27T20:23:00Z', [bonus()]), [STAR])
  assert.deepEqual(due('2026-12-27T20:30:00Z', []), [])
  assert.deepEqual(due('2026-12-27T20:30:00Z', [bonus(undefined, 'claimed')]), [])
})

test('one match has one star, also when two big clubs meet', () => {
  for (const state of ['claimed', 'published', 'unconfirmed', 'failed', 'skipped']) {
    assert.deepEqual(due('2026-12-27T20:50:00Z', [bonus(), { id: STAR, state, ts: '2026-12-27T20:25:00Z' }]), [], state)
  }
  // On 27 Dec 2026 the post still went out club by club, under the club's own id.
  assert.deepEqual(due('2026-12-27T20:50:00Z', [bonus(), { id: 'gw13-live-PYR-ZAM-star-PYR-fb-feed', state: 'published', ts: '2026-12-27T20:45:00Z' }]), [])
})

test('a match without a big club, and yesterday’s match, have no star post', () => {
  const small = fx('ENP', 'NBE')
  assert.deepEqual(due('2026-12-27T20:30:00Z', [{ ...bonus(), id: 'gw13-live-ENP-NBE-bonus-fb-feed' }], [small]), [])
  assert.deepEqual(due('2026-12-28T10:00:00Z', [bonus()]), [])
})

const man = (playerId, club, points, bonusPoints = 0) => ({ playerId, name: `لاعب ${playerId}`, club, points, bonus: bonusPoints })
const readyFor = (fixture, men) =>
  readyClubStar({ fixtures: [fixture], ledger: [{ ...bonus(), id: `gw13-live-${fixture.home}-${fixture.away}-bonus-fb-feed` }], now: at('2026-12-27T20:30:00Z'), log: () => {}, read: async (path) => (path.includes('pos=MID') ? men : []) })

test('the star is the highest scorer of the match, whichever club he plays for', async () => {
  const [post, ...more] = await readyFor(BIG, [man(1, 'PYR', 8), man(2, 'PYR', 11), man(3, 'ZAM', 15), man(4, 'ENP', 20)])
  assert.deepEqual([post.id, post.source.data.club, post.source.data.rows[0].name, post.source.data.rows[0].points], [STAR, 'ZAM', 'لاعب 3', 15])
  assert.deepEqual(more, [])
})

test('when a big club loses, the best man may be the other side’s', async () => {
  const [post] = await readyFor(fx('ENP', 'ZAM'), [man(1, 'ZAM', 6), man(2, 'ENP', 12)])
  assert.equal(post.source.data.club, 'ENP')
})

test('level on points, the one with more bonus is the star', async () => {
  const [post] = await readyFor(BIG, [man(1, 'PYR', 10, 2), man(2, 'ZAM', 10, 3)])
  assert.equal(post.source.data.rows[0].name, 'لاعب 2')
})

test('the card and the caption speak of the match and not of one club', async () => {
  const [post] = await readyFor(BIG, [man(2, 'PYR', 11)])
  assert.equal(post.caption, 'نجم ماتش بيراميدز والزمالك ⚡')
  const ctx = { crest: (c) => `crest:${c}`, shirt: () => null, photo: (u) => u, cutout: () => null, full: () => null, appShot: (n) => n }
  assert.match(renderCardHtml(post.source.card, post.source.data, ctx), /أعلى نقط في الماتش/)
})

test('a match with nobody worth a card has no star post', async () => {
  assert.deepEqual(await readyFor(BIG, [man(1, 'PYR', 5), man(3, 'ZAM', 4)]), [])
})
