#!/usr/bin/env node
/**
 * Post goals, red cards, missed penalties, half time, line-ups and results while matches are played.
 *
 *   node live/watch.mjs --dry-run --out /tmp/live      draw every card, post nothing, save nothing
 *   printf '%s' "$FB_PAGE_TOKEN" | node live/watch.mjs  the real thing (live.yml)
 *
 * The Page token arrives on stdin, like publish.mjs, so it is never in a command line or a log.
 */

import { resolve } from 'node:path'
import { apiReader } from '../build/author/sources.mjs'
import { createRenderer } from '../build/cards-v2/render.mjs'
import { filgoalReader } from './filgoal.mjs'
import { DEFAULT_STATE_DIR, dryRunOutputs, log, realOutputs } from './outputs.mjs'
import { reopening } from './renderer.mjs'
import { matchesToWatch } from './schedule.mjs'
import { fetchFixtures, fetchPlayers } from './sources.mjs'
import { watchMatches } from './watch-loop.mjs'
import { pageReader } from './yallakora.mjs'

const MINUTE_MS = 60_000

function parseArgs(argv) {
  const args = { dryRun: false, out: null, stateDir: DEFAULT_STATE_DIR, maxMinutes: 330 }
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
      bonusFollows: process.env.AFTER_MATCH_POSTS === 'on',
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
