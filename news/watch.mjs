#!/usr/bin/env node
/**
 * Watches the news from noon to midnight and posts what is ours, within minutes of it coming out.
 *
 *   node news/watch.mjs --dry-run --out /tmp/news --once --any-age   judge what is listed now, post nothing
 *   node news/watch.mjs --dry-run --out /tmp/news --ask 544949:AHL,544940:ZAM   the question each story would become
 *   printf '%s' "$FB_PAGE_TOKEN" | node news/watch.mjs                the real thing (news.yml)
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { apiReader } from '../build/author/sources.mjs'
import { createRenderer } from '../build/cards-v2/render.mjs'
import { dryRunOutputs, log, realOutputs } from '../live/outputs.mjs'
import { reopening } from '../live/renderer.mjs'
import { fetchFixtures, fetchPlayers } from '../live/sources.mjs'
import { newsReader } from './filgoal-news.mjs'
import { cairoDateAt, isOpen } from './pick.mjs'
import { askOnce } from './question.mjs'
import { lookOnce } from './run.mjs'
import { geminiWriter } from './writer.mjs'

const EVERY_MS = 3 * 60_000
/** GitHub ends a job at six hours; the next tick starts a fresh one. */
const MAX_MS = 5.5 * 60 * 60_000
const DAY_MS = 24 * 60 * 60_000

const { values: args } = parseArgs({
  options: { 'dry-run': { type: 'boolean' }, out: { type: 'string' }, once: { type: 'boolean' }, 'any-age': { type: 'boolean' }, ask: { type: 'string' }, 'state-dir': { type: 'string' } },
})
if ((args['any-age'] || args.ask) && !args['dry-run']) throw new Error('--any-age and --ask are for rehearsals; they need --dry-run.')

/** A rehearsal at any hour: it is 1:00 PM in Cairo, and every story listed has just come out. */
function rehearsal(reader) {
  const now = Date.parse(`${cairoDateAt(Date.now())}T11:00:00Z`)
  return {
    clock: { now: () => now },
    questionAfterMs: 0,
    reader: { list: reader.list, article: async (id) => ({ ...(await reader.article(id)), publishedAt: new Date(now - 60_000).toISOString() }) },
  }
}

/** Each story on its own, as if it were the only one on the page today. */
async function rehearseQuestions(list, deps) {
  for (const [id, club] of list.split(',').map((x) => x.trim().split(':'))) {
    log(`question about ${id} (${club})`)
    const posted = { id: `news-${id}-fb-feed`, kind: 'news', state: 'published', story: 'news', club, ts: new Date(deps.clock.now()).toISOString() }
    const book = [posted]
    const ledger = { read: () => book, append: (r) => { book.push(r) }, save: async () => {} }
    await askOnce({ asked: new Set(), fixtures: [], deps: { ...deps, ledger } }).catch((err) => log(`  failed: ${err.message}`))
  }
}

async function main() {
  const outputs = args['dry-run'] ? dryRunOutputs(args.out) : realOutputs(args['state-dir'])
  const read = apiReader()
  const [fixtures, players] = await Promise.all([fetchFixtures(read), fetchPlayers(read)])
  const rules = JSON.parse(readFileSync(fileURLToPath(new URL('../build/copy-rules.json', import.meta.url)), 'utf8'))
  const renderer = reopening(createRenderer)
  const real = { clock: { now: Date.now }, reader: newsReader() }
  const deps = {
    ...outputs, players, rules, log,
    ...(args['any-age'] || args.ask ? rehearsal(real.reader) : real),
    writer: geminiWriter({ key: process.env.GEMINI_API_KEY, log }),
    render: (source) => renderer.draw(source, 'jpeg'),
  }
  const seen = new Set()
  const asked = new Set()
  const started = Date.now()
  try {
    log(`${args['dry-run'] ? 'DRY RUN' : 'LIVE'}: watching the news`)
    if (args.ask) return await rehearseQuestions(args.ask, deps)
    do {
      const near = args['any-age'] ? [] : fixtures.filter((f) => Math.abs(Date.parse(f.kickoffAt) - Date.now()) < DAY_MS)
      await lookOnce({ seen, fixtures: near, deps }).catch((err) => log(`  this look failed: ${err.message}`))
      await askOnce({ asked, fixtures: near, deps }).catch((err) => log(`  no question this time: ${err.message}`))
      if (args.once) break
      await new Promise((r) => setTimeout(r, EVERY_MS))
    } while (isOpen(Date.now()) && Date.now() - started < MAX_MS)
  } finally {
    await renderer.close()
  }
}

main().catch((err) => {
  console.error(err.stack ?? err.message)
  process.exit(1)
})
