import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DROPPED, planUnschedule, UNSCHEDULED } from '../publish/unschedule-plan.mjs'
import { selectSchedulable } from '../publish/schedule-plan.mjs'

const post = (id, over = {}) => ({
  id,
  strategy: 'fb-scheduled',
  publishAt: '2026-09-04T11:00:00Z',
  caption: 'كلام',
  media: { sha256: 'a'.repeat(64) },
  ...over,
})

const MANIFEST = { posts: [post('gw03-d7-1400-fb-feed'), post('gw03-d7-2000-fb-feed'), post('gw03-d7-1200-fb-feed')] }
const led = (id, state, extra = {}) => ({ ts: '2026-09-04T03:00:00.000Z', id, state, ...extra })

test('a scheduled post is planned for deletion, carrying the remote id to delete', () => {
  const ledger = [led('gw03-d7-1400-fb-feed', 'claimed'), led('gw03-d7-1400-fb-feed', 'scheduled', { remoteId: '122' })]
  const plan = planUnschedule({ manifest: MANIFEST, ledger, ids: ['gw03-d7-1400-fb-feed'] })
  assert.deepEqual(plan.toDelete, [{ id: 'gw03-d7-1400-fb-feed', remoteId: '122' }])
  assert.deepEqual(plan.notScheduled, [])
  assert.deepEqual(plan.unknown, [])
})

// Deleting something Facebook never took is not an error, but it must not be reported as a deletion
// either — the operator asked for a state, and it is already in it.
test('a post Facebook never took is reported, not deleted', () => {
  const plan = planUnschedule({ manifest: MANIFEST, ledger: [], ids: ['gw03-d7-1400-fb-feed'] })
  assert.deepEqual(plan.toDelete, [])
  assert.deepEqual(plan.notScheduled, ['gw03-d7-1400-fb-feed'])
})

// A typo in an id must not silently unschedule nothing and report success.
test('an id that is not in the manifest is refused by name', () => {
  const plan = planUnschedule({ manifest: MANIFEST, ledger: [], ids: ['gw03-d7-9999-fb-feed'] })
  assert.deepEqual(plan.unknown, ['gw03-d7-9999-fb-feed'])
})

// A post already published is gone from our side. Deleting a LIVE post is a different, louder act
// than pulling one out of a queue, and this tool must never be the thing that does it by accident.
test('a published post is never planned for deletion', () => {
  const ledger = [led('gw03-d7-1400-fb-feed', 'scheduled', { remoteId: '122' }), led('gw03-d7-1400-fb-feed', 'published', { remoteId: '122' })]
  const plan = planUnschedule({ manifest: MANIFEST, ledger, ids: ['gw03-d7-1400-fb-feed'] })
  assert.deepEqual(plan.toDelete, [])
  assert.deepEqual(plan.notScheduled, ['gw03-d7-1400-fb-feed'])
})

// The whole point: after the unschedule entry lands, the ordinary scheduler must offer the post
// again. If this fails the post is stranded — deleted at Facebook and never re-sent.
test('an unscheduled post is offered to the scheduler again', () => {
  const before = [led('gw03-d7-1400-fb-feed', 'scheduled', { remoteId: '122' })]
  const now = new Date('2026-09-04T06:00:00Z')

  const held = selectSchedulable({ manifest: MANIFEST, ledger: before, now })
  assert.ok(held.alreadyScheduled.some((p) => p.id === 'gw03-d7-1400-fb-feed'), 'held while scheduled')

  const after = [...before, led('gw03-d7-1400-fb-feed', UNSCHEDULED)]
  const reopened = selectSchedulable({ manifest: MANIFEST, ledger: after, now })
  assert.ok(reopened.toSchedule.some((p) => p.id === 'gw03-d7-1400-fb-feed'), 'offered again once unscheduled')
  assert.equal(reopened.alreadyScheduled.some((p) => p.id === 'gw03-d7-1400-fb-feed'), false)
})

test('duplicate ids are collapsed so nothing is deleted twice', () => {
  const ledger = [led('gw03-d7-1400-fb-feed', 'scheduled', { remoteId: '122' })]
  const ids = ['gw03-d7-1400-fb-feed', 'gw03-d7-1400-fb-feed']
  assert.equal(planUnschedule({ manifest: MANIFEST, ledger, ids }).toDelete.length, 1)
})

// The mirror of the round-trip test above, and the reason two states exist. `unscheduled` is
// non-terminal so a replaced card is re-sent; a RETIRED post must not be, or the delete and the
// next authoring pass would fight each other forever.
test('a dropped post is never offered to the scheduler again', () => {
  const ledger = [
    led('gw03-d7-1400-fb-feed', 'scheduled', { remoteId: '122' }),
    led('gw03-d7-1400-fb-feed', DROPPED, { remoteId: '122' }),
  ]
  const plan = selectSchedulable({ manifest: MANIFEST, ledger, now: new Date('2026-09-04T06:00:00Z') })
  assert.equal(plan.toSchedule.some((p) => p.id === 'gw03-d7-1400-fb-feed'), false, 'must stay gone')
  assert.equal(plan.alreadyScheduled.some((p) => p.id === 'gw03-d7-1400-fb-feed'), false)
})

test('the two states are not the same state', () => {
  assert.notEqual(UNSCHEDULED, DROPPED)
})

// Facebook publishes a scheduled post itself and nothing ever writes `published` for it, so a post
// whose time has passed still reads `scheduled` — and is LIVE on the page. Found 2026-10-20, when
// the first automatic refresh after a moved kick-off listed yesterday's results card among the
// changed posts: without this it would have deleted a card the page had shown since morning.
test('a scheduled post whose time has passed is live, and is never planned for deletion', () => {
  const ledger = [
    led('gw03-d7-1400-fb-feed', 'scheduled', { remoteId: '122', scheduledFor: '2026-09-04T11:00:00Z' }),
    led('gw03-d7-2000-fb-feed', 'scheduled', { remoteId: '123', scheduledFor: '2026-09-04T17:00:00Z' }),
  ]
  const plan = planUnschedule({
    manifest: MANIFEST,
    ledger,
    ids: ['gw03-d7-1400-fb-feed', 'gw03-d7-2000-fb-feed'],
    now: Date.parse('2026-09-04T12:00:00Z'),
  })
  assert.deepEqual(plan.toDelete, [{ id: 'gw03-d7-2000-fb-feed', remoteId: '123' }])
  assert.deepEqual(plan.notScheduled, ['gw03-d7-1400-fb-feed'])
})

/* ── a replacement needs time to go back in (review, 2026-12-27) ── */

// Meta takes nothing inside ten minutes. Pulled back at 11:55, the noon post was deleted and never re-sent.
test('a post about to go out is not pulled back to be replaced', () => {
  const id = 'gw03-d7-1400-fb-feed'
  const ledger = [led(id, 'scheduled', { remoteId: '122', scheduledFor: '2026-09-04T11:00:00Z' })]
  const at = (iso, willResend) => planUnschedule({ manifest: MANIFEST, ledger, ids: [id], now: Date.parse(iso), willResend })
  assert.deepEqual([at('2026-09-04T10:55:00Z', true).toDelete, at('2026-09-04T10:55:00Z', true).tooClose], [[], [id]])
  assert.equal(at('2026-09-04T10:40:00Z', true).toDelete.length, 1)
  assert.equal(at('2026-09-04T10:55:00Z', false).toDelete.length, 1, 'a post being retired has nothing to go back in')
})
