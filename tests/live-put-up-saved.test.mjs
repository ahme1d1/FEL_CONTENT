/** A post's outcome must reach the live-ledger branch, not only its claim: the club stars wait for «published» there. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { putUpAndSave } from '../live/actions.mjs'
import { bonusId, postBonus } from '../live/after-match-plan.mjs'
import { starsDue } from '../live/club-star.mjs'
import { postReady } from '../live/ready-posts.mjs'

const NOW = Date.parse('2026-12-27T20:26:13Z')
const MATCH = { id: 'f2', gw: 13, home: 'PYR', away: 'ZAM', homeClub: { short: 'بيراميدز' }, awayClub: { short: 'الزمالك' }, kickoffAt: '2026-12-27T18:00:00Z', status: 'FINISHED', homeScore: 1, awayScore: 0 }
const POST = { id: 'x', kind: 'roundRanking', source: { card: 'X', data: {} }, caption: 'c', fixture: MATCH }

/** `saved` is what the next job finds on the branch. */
function world({ failSaveNo = 0, publish = async () => ({ postId: '1_2', remoteId: '2' }) } = {}) {
  const book = []
  const seen = { saved: [], logs: [], saves: 0 }
  const deps = {
    ledger: {
      read: () => book,
      append: (r) => { book.push(r); return r },
      save: async () => {
        seen.saves += 1
        if (seen.saves === failSaveNo) throw new Error('GitHub is down')
        seen.saved = [...book]
      },
    },
    render: async () => Buffer.from('jpg'), publish, notify: async () => {}, clock: { now: () => NOW }, log: (l) => seen.logs.push(l),
    players: [], eventsOf: async () => [{ id: 19, name: 'أحمد الشناوي', club: 'PYR', bonus: 3, bps: 40 }],
  }
  return { deps, seen }
}
const states = (records, id) => records.filter((r) => r.id === id).map((r) => r.state)

test('the bonus card is saved as published, so the best men of both clubs follow it', async () => {
  const { deps, seen } = world()
  await postBonus({ fixtures: [MATCH], deps })
  assert.deepEqual(states(seen.saved, bonusId(MATCH)), ['claimed', 'published'])
  const due = starsDue({ fixtures: [MATCH], ledger: seen.saved, now: NOW + 9 * 60_000 })
  assert.deepEqual(due.map((d) => d.club), ['PYR', 'ZAM'])
})

test('the round’s own posts are saved as published too', async () => {
  const { deps, seen } = world()
  await postReady({ posts: [POST], deps })
  assert.deepEqual(states(seen.saved, 'x'), ['claimed', 'published'])
})

test('a refusal is saved as well', async () => {
  const { deps, seen } = world({ publish: async () => { throw Object.assign(new Error('no'), { refused: true }) } })
  await postReady({ posts: [POST], deps })
  assert.deepEqual(states(seen.saved, 'x'), ['claimed', 'failed'])
})

test('an outcome that cannot be saved is said in the log and does not stop the job', async () => {
  const { deps, seen } = world({ failSaveNo: 2 })
  await putUpAndSave({ ...POST, details: {}, deps, alert: { once: async () => {} } })
  assert.match(seen.logs.join('\n'), /not saved yet: GitHub is down/)
})
