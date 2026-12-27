import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readyClubStar, starsDue } from '../live/club-star.mjs'

const SHORT = { PYR: 'بيراميدز', ZAM: 'الزمالك', ENP: 'إنبي', NBE: 'البنك' }
const fx = (home, away, over = {}) => ({ id: home, gw: 13, home, away, kickoffAt: '2026-12-27T18:00:00Z', status: 'FINISHED', homeClub: { short: SHORT[home] }, awayClub: { short: SHORT[away] }, ...over })
const BIG = fx('PYR', 'ZAM')
const bonus = (ts = '2026-12-27T20:15:00Z', state = 'published') => ({ id: 'gw13-live-PYR-ZAM-bonus-fb-feed', state, ts })
const star = (club, ts) => ({ id: `gw13-live-PYR-ZAM-star-${club}-fb-feed`, state: 'published', ts })
const at = (iso) => Date.parse(iso)
const due = (now, ledger, fixtures = [BIG]) => starsDue({ fixtures, ledger, now: at(now) }).map((s) => s.club)

test('a big club’s star follows the bonus card by some minutes, never before it', () => {
  assert.deepEqual(due('2026-12-27T20:22:00Z', [bonus()]), [])
  assert.deepEqual(due('2026-12-27T20:23:00Z', [bonus()]), ['PYR', 'ZAM'])
  assert.deepEqual(due('2026-12-27T20:30:00Z', []), [])
  assert.deepEqual(due('2026-12-27T20:30:00Z', [bonus(undefined, 'claimed')]), [])
})

test('when two big clubs meet, the second star waits its turn', () => {
  assert.deepEqual(due('2026-12-27T20:28:00Z', [bonus(), star('PYR', '2026-12-27T20:25:00Z')]), [])
  assert.deepEqual(due('2026-12-27T20:35:00Z', [bonus(), star('PYR', '2026-12-27T20:25:00Z')]), ['ZAM'])
})

test('other clubs, and yesterday’s match, have no star post', () => {
  const small = fx('ENP', 'NBE')
  assert.deepEqual(due('2026-12-27T20:30:00Z', [{ ...bonus(), id: 'gw13-live-ENP-NBE-bonus-fb-feed' }], [small]), [])
  assert.deepEqual(due('2026-12-28T10:00:00Z', [bonus()]), [])
})

const man = (playerId, club, points, bonusPoints = 0) => ({ playerId, name: `لاعب ${playerId}`, club, points, bonus: bonusPoints })
const ready = (men) => readyClubStar({ fixtures: [BIG], ledger: [bonus()], now: at('2026-12-27T20:30:00Z'), log: () => {}, read: async (path) => (path.includes('pos=MID') ? men : []) })

test('the star is the club’s highest scorer, and the caption says whose and against whom', async () => {
  const [post] = await ready([man(1, 'PYR', 8), man(2, 'PYR', 11), man(3, 'ZAM', 15)])
  assert.deepEqual([post.source.card, post.source.data.rows[0].name, post.source.data.rows[0].points], ['V2_CLUB_REPORT', 'لاعب 2', 11])
  assert.equal(post.caption, 'نجم بيراميدز قدام الزمالك ⚡')
  assert.equal(post.id, 'gw13-live-PYR-ZAM-star-PYR-fb-feed')
})

test('a club with nobody worth a card leaves the turn to the other', async () => {
  const [post] = await ready([man(1, 'PYR', 5), man(3, 'ZAM', 9)])
  assert.equal(post.source.data.club, 'ZAM')
  assert.deepEqual(await ready([man(1, 'PYR', 5)]), [])
})
