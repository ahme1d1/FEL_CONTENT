#!/usr/bin/env node
/**
 * Post goals, red cards, missed penalties, half time, line-ups and results while matches are played.
 *
 *   node live/watch.mjs --dry-run --out /tmp/live      draw every card, post nothing, save nothing
 *   printf '%s' "$FB_PAGE_TOKEN" | node live/watch.mjs  the real thing (live.yml)
 *
 * The Page token arrives on stdin, like publish.mjs, so it is never in a command line or a log.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { apiReader } from '../build/author/sources.mjs'
import { createRenderer } from '../build/cards-v2/render.mjs'
import { notify } from '../publish/notify.mjs'
import { amendCaption, publishPhotoNow } from '../publish/platforms/fb-now.mjs'
import { filgoalReader } from './filgoal.mjs'
import { openLedgerStore } from './ledger-store.mjs'
import { reopening } from './renderer.mjs'
import { matchesToWatch } from './schedule.mjs'
import { fetchFixtures, fetchPlayers } from './sources.mjs'
import { watchMatches } from './watch-loop.mjs'
import { pageReader } from './yallakora.mjs'

const MINUTE_MS = 60_000

function parseArgs(argv) {
  const args = { dryRun: false, out: null, stateDir: resolve('..', 'fel-live-state'), maxMinutes: 330 }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dry-run') args.dryRun = true
    else if (argv[i] === '--out') args.out = argv[++i]
    else if (argv[i] === '--state-dir') args.stateDir = resolve(argv[++i])
    else if (argv[i] === '--max-minutes') args.maxMinutes = Number(argv[++i])
    else throw new Error(`Unexpected argument "${argv[i]}".`)
  }
  if (!(args.maxMinutes > 0)) throw new Error('--max-minutes must be a positive number.')
  return args
}

const log = (line) => console.log(`${new Date().toISOString()} ${line}`)

/** Same shape as the real ones; the ledger lives in memory and the posts are only printed. */
function dryRunOutputs(out) {
  const book = []
  if (out) mkdirSync(out, { recursive: true })
  return {
    ledger: { read: () => book, append: (r) => { book.push(r) }, save: async () => {}, syncMain: async () => {} },
    publish: async ({ id, caption, image }) => {
      if (out) writeFileSync(join(out, `${id}.jpg`), image)
      log(`WOULD POST ${id}\n${caption}`)
      return { postId: `DRYRUN_${book.length}`, remoteId: `DRYRUN_${book.length}` }
    },
    amend: async ({ postId, caption }) => log(`WOULD CHANGE ${postId}\n${caption}`),
    notify: async ({ text }) => log(`WOULD ALERT ${text}`),
  }
}

function realOutputs(stateDir) {
  const pageId = process.env.FB_PAGE_ID
  if (!pageId) throw new Error('Missing required environment: FB_PAGE_ID.')
  const token = readFileSync(0, 'utf8').trim()
  if (!token) throw new Error('No Page access token on stdin.')
  return {
    ledger: openLedgerStore({ repoDir: process.cwd(), stateDir }),
    publish: ({ caption, image }) => publishPhotoNow({ token, pageId, caption, image }),
    amend: ({ postId, caption }) => amendCaption({ token, postId, caption }),
    notify,
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const outputs = args.dryRun ? dryRunOutputs(args.out) : realOutputs(args.stateDir)
  // A watcher that died between saving a result and copying it to main leaves main out of date, and
  // a single-match day's evening results post would then repeat that match.
  await outputs.ledger.syncMain().catch((err) => log(`main's copy of the record is not up to date: ${err.message}`))
  const read = apiReader()
  const fixtures = await fetchFixtures(read)

  const active = matchesToWatch({ fixtures, ledger: outputs.ledger.read(), now: Date.now(), followUp: true })
  if (!active.length) {
    log('No match is on or about to start.')
    return
  }
  log(`${args.dryRun ? 'DRY RUN' : 'LIVE'}: watching ${active.map((f) => `${f.home}-${f.away}`).join(', ')}`)

  const players = await fetchPlayers(read)
  const renderer = reopening(createRenderer)
  try {
    await watchMatches({
      ...outputs,
      fixtures,
      players,
      reader: filgoalReader(),
      secondSite: pageReader(),
      render: (source) => renderer.draw(source, 'jpeg'),
      clock: { now: Date.now, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) },
      log,
      maxMs: args.maxMinutes * MINUTE_MS,
    })
  } finally {
    await renderer.close()
  }
}

main().catch((err) => {
  console.error(err.stack ?? err.message)
  process.exit(1)
})
