import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  parsePosts,
  parsePageInsights,
  attachKinds,
  liveKinds,
  latestPerPost,
  summarizeByKind,
} from '../publish/insights-plan.mjs'

// The shape Graph v26 returns for /{page}/posts with the fields insights.mjs asks for (2026-12-16).
const graphPost = (over = {}) => ({
  id: '1236455056218105_122133185511405259',
  created_time: '2026-12-16T10:00:08+0000',
  message: 'آخر يوم في الجولة 11 ⚽',
  permalink_url: 'https://www.facebook.com/photo.php?fbid=122133185511405259',
  reactions: { data: [], summary: { total_count: 1 } },
  comments: { data: [], summary: { total_count: 2 } },
  shares: { count: 3 },
  insights: {
    data: [
      { name: 'post_media_view', period: 'lifetime', values: [{ value: 45 }] },
      { name: 'post_total_media_view_unique', period: 'lifetime', values: [{ value: 0 }] },
    ],
  },
  ...over,
})

test('a post becomes one row with its views and engagement', () => {
  const [row] = parsePosts({ data: [graphPost()] }, { fetchedAt: '2026-12-16T22:00:00Z' })
  assert.deepEqual(row, {
    fetchedAt: '2026-12-16T22:00:00Z',
    postId: '1236455056218105_122133185511405259',
    remoteId: '122133185511405259',
    createdAt: '2026-12-16T10:00:08+0000',
    views: 45,
    uniqueViewers: 0,
    reactions: 1,
    comments: 2,
    shares: 3,
  })
})

// Graph omits `shares` entirely on a post nobody shared, and omits insights it has not computed.
test('missing counts read as zero, never as undefined', () => {
  const bare = graphPost({ shares: undefined, insights: undefined, reactions: undefined, comments: undefined })
  const [row] = parsePosts({ data: [bare] }, { fetchedAt: 'x' })
  assert.deepEqual([row.views, row.reactions, row.comments, row.shares], [0, 0, 0, 0])
})

test('page insights become one row per day', () => {
  const rows = parsePageInsights({
    data: [
      { name: 'page_follows', values: [{ end_time: '2026-12-10T08:00:00+0000', value: 756 }, { end_time: '2026-12-11T08:00:00+0000', value: 758 }] },
      { name: 'page_daily_follows_unique', values: [{ end_time: '2026-12-10T08:00:00+0000', value: 0 }, { end_time: '2026-12-11T08:00:00+0000', value: 2 }] },
    ],
  })
  assert.deepEqual(rows, [
    { date: '2026-12-10', page_follows: 756, page_daily_follows_unique: 0 },
    { date: '2026-12-11', page_follows: 758, page_daily_follows_unique: 2 },
  ])
})

// The ledger stores the bare object id Meta returned on scheduling; Graph lists posts as page_object.
test('a post is matched to our manifest kind through the ledger remote id', () => {
  const rows = parsePosts({ data: [graphPost()] }, { fetchedAt: 'x' })
  const ledger = [{ id: 'gw11-d5-1200-fb-feed', state: 'scheduled', remoteId: '122133185511405259' }]
  const kinds = { 'gw11-d5-1200-fb-feed': 'matchday' }
  const [row] = attachKinds(rows, { ledger, kinds })
  assert.equal(row.ourId, 'gw11-d5-1200-fb-feed')
  assert.equal(row.kind, 'matchday')
})

// The app launch and the prize posts were made by hand, outside any manifest. They still count.
test('a post we did not author through the pipeline is kept as manual', () => {
  const rows = parsePosts({ data: [graphPost({ id: '1_999' })] }, { fetchedAt: 'x' })
  const [row] = attachKinds(rows, { ledger: [], kinds: {} })
  assert.equal(row.ourId, null)
  assert.equal(row.kind, 'manual')
})

test('only the newest snapshot of each post is used', () => {
  const snaps = [
    { postId: 'a', fetchedAt: '2026-12-15T22:00:00Z', views: 10 },
    { postId: 'a', fetchedAt: '2026-12-16T22:00:00Z', views: 40 },
    { postId: 'b', fetchedAt: '2026-12-16T22:00:00Z', views: 5 },
  ]
  assert.deepEqual(latestPerPost(snaps).map((s) => [s.postId, s.views]), [['a', 40], ['b', 5]])
})

test('kinds are ranked by average views, with engagement alongside', () => {
  const rows = [
    { kind: 'question', views: 140, reactions: 3, comments: 1, shares: 0 },
    { kind: 'question', views: 130, reactions: 2, comments: 0, shares: 0 },
    { kind: 'results', views: 60, reactions: 1, comments: 0, shares: 0 },
  ]
  assert.deepEqual(summarizeByKind(rows), [
    { kind: 'question', posts: 2, avgViews: 135, avgReactions: 2.5, avgComments: 0.5, shares: 0 },
    { kind: 'results', posts: 1, avgViews: 60, avgReactions: 1, avgComments: 0, shares: 0 },
  ])
})

// Live posts are never in a manifest, so their kind comes from the live ledger itself.
test('goal and full-time posts are counted under their own kinds', () => {
  const ledger = [
    { id: 'gw12-live-CRA-AHL-h1-fb-feed', state: 'claimed' },
    { id: 'gw12-live-CRA-AHL-h1-fb-feed', state: 'published', kind: 'liveGoal', remoteId: '900' },
    { id: 'gw12-live-CRA-AHL-ft-fb-feed', state: 'published', kind: 'fullTime', remoteId: '901' },
  ]
  const rows = attachKinds([{ remoteId: '900' }, { remoteId: '901' }, { remoteId: '902' }], { ledger, kinds: liveKinds(ledger) })
  assert.deepEqual(rows.map((r) => r.kind), ['liveGoal', 'fullTime', 'manual'])
})
