/**
 * What our Facebook posts did, as plain rows. Pure, so it is tested with no account.
 *
 * insights.mjs fetches; this file only shapes. Meta retired post_impressions, post_clicks and
 * post_engaged_users on 2025-11-15, so views are `post_media_view` (times a post entered a
 * screen). `post_total_media_view_unique` is kept because it is free, but on this Page it reads 0
 * for photo posts, so nothing ranks on it.
 */

const metricValue = (insights, name) =>
  insights?.data?.find((m) => m.name === name)?.values?.[0]?.value ?? 0

/** @returns {Array<object>} one row per post in a /{page}/posts response */
export function parsePosts(response, { fetchedAt }) {
  return (response?.data ?? []).map((p) => ({
    fetchedAt,
    postId: p.id,
    remoteId: String(p.id).split('_').pop(),
    createdAt: p.created_time,
    views: metricValue(p.insights, 'post_media_view'),
    uniqueViewers: metricValue(p.insights, 'post_total_media_view_unique'),
    reactions: p.reactions?.summary?.total_count ?? 0,
    comments: p.comments?.summary?.total_count ?? 0,
    shares: p.shares?.count ?? 0,
  }))
}

/** /{page}/insights?period=day → one row per day, one column per metric */
export function parsePageInsights(response) {
  const byDate = new Map()
  for (const metric of response?.data ?? []) {
    for (const { end_time: end, value } of metric.values ?? []) {
      const date = String(end).slice(0, 10)
      byDate.set(date, { ...(byDate.get(date) ?? { date }), [metric.name]: value })
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Name each Facebook post with our own post id and its manifest kind. The ledger holds the bare
 * object id Meta returned when the post was scheduled; Graph lists the post as page_object.
 */
export function attachKinds(rows, { ledger, kinds }) {
  const ourIdByRemote = new Map(
    ledger.filter((r) => r.remoteId && r.id?.endsWith('fb-feed')).map((r) => [String(r.remoteId), r.id]),
  )
  return rows.map((row) => {
    const ourId = ourIdByRemote.get(row.remoteId) ?? null
    return { ...row, ourId, kind: ourId ? (kinds[ourId] ?? 'unknown') : 'manual' }
  })
}

/** post id → kind for posts made during a match, which no manifest lists; their ledger says what they are. */
export const liveKinds = (ledger) => Object.fromEntries(ledger.filter((r) => r.kind).map((r) => [r.id, r.kind]))

/** Snapshots accumulate daily; a post's numbers only grow, so the newest one is the truth. */
export function latestPerPost(snapshots) {
  const latest = new Map()
  for (const s of snapshots) {
    const seen = latest.get(s.postId)
    if (!seen || s.fetchedAt > seen.fetchedAt) latest.set(s.postId, s)
  }
  return [...latest.values()]
}

const round1 = (n) => Math.round(n * 10) / 10

/** Which formats work: average views and engagement per kind, best first. */
export function summarizeByKind(rows) {
  const groups = new Map()
  for (const r of rows) groups.set(r.kind, [...(groups.get(r.kind) ?? []), r])
  return [...groups.entries()]
    .map(([kind, list]) => {
      const avg = (key) => round1(list.reduce((s, r) => s + (r[key] ?? 0), 0) / list.length)
      return {
        kind,
        posts: list.length,
        avgViews: avg('views'),
        avgReactions: avg('reactions'),
        avgComments: avg('comments'),
        shares: list.reduce((s, r) => s + (r.shares ?? 0), 0),
      }
    })
    .sort((a, b) => b.avgViews - a.avgViews)
}
