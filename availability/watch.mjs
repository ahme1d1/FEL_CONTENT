#!/usr/bin/env node
/**
 * One look at who can play (run.mjs), and leave.
 *
 *   node availability/watch.mjs --dry-run --no-save      read and decide, change and remember nothing
 *   node availability/watch.mjs --dry-run                a trial: remembers, and tells Telegram what it would do
 *   node availability/watch.mjs                          the real thing (availability.yml)
 */

import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { DEFAULT_API_BASE, apiReader } from '../build/author/sources.mjs'
import { openLedgerStore } from '../live/ledger-store.mjs'
import { log } from '../live/outputs.mjs'
import { fetchFixtures, fetchPlayers } from '../live/sources.mjs'
import { newsReader } from '../news/filgoal-news.mjs'
import { FILGOAL } from '../live/filgoal.mjs'
import { notify } from '../publish/notify.mjs'
import { appWriter } from './app.mjs'
import { availabilityReader } from './reader.mjs'
import { lookOnce } from './run.mjs'
import { yallakoraReader } from './yallakora-news.mjs'

const { values: args } = parseArgs({ options: { 'dry-run': { type: 'boolean' }, 'no-save': { type: 'boolean' }, 'state-dir': { type: 'string' } } })
if (args['no-save'] && !args['dry-run']) throw new Error('--no-save is for rehearsals; it needs --dry-run.')

function openBook() {
  if (args['no-save']) { const book = []; return { read: () => book, append: (r) => { book.push(r) }, save: async () => {} } }
  return openLedgerStore({ repoDir: process.cwd(), stateDir: resolve(args['state-dir'] ?? '../fel-availability-state'), branch: 'availability-ledger', file: 'availability.jsonl' })
}

async function main() {
  const read = apiReader()
  const [fixtures, players, clubs] = await Promise.all([fetchFixtures(read), fetchPlayers(read), read('/clubs')])
  const short = new Map(clubs.map((c) => [c.id, c.short]))
  const mode = args['dry-run'] ? 'dry' : 'on'
  log(`${mode === 'on' ? 'LIVE' : 'TRIAL'}: who can play`)
  const done = await lookOnce({
    mode, fixtures, log,
    players: players.map((p) => ({ ...p, clubName: short.get(p.club) ?? p.club })),
    book: openBook(),
    sites: [
      { name: 'FilGoal', isNumbered: true, url: (id) => `${FILGOAL}/articles/${id}`, reader: newsReader() },
      { name: 'Yallakora', isNumbered: false, url: (id) => `https://www.yallakora.com/egyptian-league/3031/news/${id}/x`, reader: yallakoraReader() },
    ],
    model: availabilityReader({ key: process.env.GEMINI_API_KEY, log }),
    app: mode === 'on' ? appWriter({ base: DEFAULT_API_BASE, key: process.env.AVAILABILITY_KEY }) : null,
    eventsOf: async (id) => (await read(`/fixtures/${id}/events`)).players,
    clock: { now: Date.now },
    notify: args['no-save'] ? async ({ text }) => log(`WOULD TELL\n${text}`) : notify,
  })
  log(`${done.length} change(s)`)
}

main().catch((err) => {
  console.error(err.stack ?? err.message)
  process.exit(1)
})
