#!/usr/bin/env node
/**
 * What our Facebook posts did: one snapshot a day, appended to publish/insights.jsonl.
 *
 *   printf '%s' "$FB_PAGE_TOKEN" | node publish/insights.mjs              # fetch and append
 *   printf '%s' "$FB_PAGE_TOKEN" | node publish/insights.mjs --dry-run    # fetch and print only
 *   node publish/insights.mjs --report                                     # summarize, no network
 *
 * Read-only against Meta: two GETs, nothing written to the Page. The token is read from stdin
 * once, like schedule-facebook.mjs, so it never appears in argv or the process list.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { appendLedger, readLedger } from './ledger.mjs'
import {
  attachKinds,
  latestPerPost,
  liveKinds,
  parsePageInsights,
  parsePosts,
  summarizeByKind,
} from './insights-plan.mjs'

const GRAPH = 'https://graph.facebook.com/v21.0'
/** main's copy of what live/watch.mjs posted. */
const LIVE_LEDGER = 'publish/live-ledger.jsonl'
const OUT = 'publish/insights.jsonl'
const LOOKBACK_DAYS = 30
const POST_FIELDS = [
  'id',
  'created_time',
  'permalink_url',
  'shares',
  'reactions.summary(total_count).limit(0)',
  'comments.summary(true).limit(0)',
  'insights.metric(post_media_view,post_total_media_view_unique)',
].join(',')
const PAGE_METRICS = 'page_follows,page_daily_follows_unique,page_daily_unfollows_unique,page_media_view,page_post_engagements'

function readToken() {
  try {
    return readFileSync(0, 'utf8').trim()
  } catch {
    return ''
  }
}

async function graphGet(path, params, token) {
  const url = `${GRAPH}${path}?${new URLSearchParams({ ...params, access_token: token })}`
  const res = await fetch(url)
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`GET ${path} failed: ${json?.error?.message ?? `HTTP ${res.status}`}`)
  return json
}

/** post id → manifest kind, across every manifest we have */
function manifestKinds() {
  const kinds = {}
  for (const f of readdirSync('manifests').filter((n) => n.endsWith('.json'))) {
    for (const p of JSON.parse(readFileSync(`manifests/${f}`, 'utf8')).posts ?? []) kinds[p.id] = p.kind
  }
  return kinds
}

async function collect({ dryRun }) {
  const pageId = process.env.FB_PAGE_ID
  if (!pageId) throw new Error('Missing required environment: FB_PAGE_ID.')
  const token = readToken()
  if (!token) throw new Error('No Page access token on stdin.')

  const fetchedAt = new Date().toISOString()
  const since = Math.floor(Date.now() / 1000) - LOOKBACK_DAYS * 86400
  const posts = await graphGet(`/${pageId}/posts`, { fields: POST_FIELDS, since: String(since), limit: '100' }, token)
  const page = await graphGet(`/${pageId}/insights`, { metric: PAGE_METRICS, period: 'day', since: String(since - 86400 * 7) }, token)

  const live = readLedger(LIVE_LEDGER)
  const rows = attachKinds(parsePosts(posts, { fetchedAt }), {
    ledger: [...readLedger('publish/ledger.jsonl'), ...live],
    kinds: { ...manifestKinds(), ...liveKinds(live) },
  })
  const days = parsePageInsights(page)
  const records = [
    ...rows.map((r) => ({ type: 'post', ...r })),
    ...days.map((d) => ({ type: 'page', fetchedAt, ...d })),
  ]

  console.log(`INSIGHTS ${dryRun ? 'DRY RUN ' : ''}at ${fetchedAt} — ${rows.length} posts, ${days.length} page days`)
  if (dryRun) return report(records)
  for (const r of records) appendLedger(OUT, r)
  console.log(`  appended ${records.length} records to ${OUT}`)
}

function report(records = readLedger(OUT)) {
  if (!records.length) return console.log(`No insights yet: ${existsSync(OUT) ? 'empty' : 'missing'} ${OUT}.`)
  const posts = latestPerPost(records.filter((r) => r.type === 'post'))
  console.log('\nBy format, best first (views = times the post entered a screen):')
  console.table(summarizeByKind(posts))

  const days = records.filter((r) => r.type === 'page').sort((a, b) => a.date.localeCompare(b.date))
  const latest = new Map(days.map((d) => [d.date, d]))
  const series = [...latest.values()].filter((d) => d.page_follows != null)
  if (series.length > 1) {
    const [first, last] = [series[0], series.at(-1)]
    console.log(`Followers ${first.page_follows} (${first.date}) → ${last.page_follows} (${last.date}): ${last.page_follows - first.page_follows >= 0 ? '+' : ''}${last.page_follows - first.page_follows}`)
  }
}

const args = process.argv.slice(2)
const run = args.includes('--report') ? Promise.resolve(report()) : collect({ dryRun: args.includes('--dry-run') })
run.catch((err) => {
  console.error(err.message)
  process.exit(1)
})
