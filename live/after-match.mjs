#!/usr/bin/env node
/**
 * Post the bonus card of every match whose stats have been looked at twice. Runs for a minute and leaves.
 *
 *   node live/after-match.mjs --due                         one line per match that is ready, or nothing
 *   node live/after-match.mjs --dry-run --out /tmp/bonus    draw the cards, post nothing, save nothing
 *   node live/after-match.mjs --dry-run --now 2026-12-24T21:00:00Z   rehearse a night that has passed
 *   printf '%s' "$FB_PAGE_TOKEN" | node live/after-match.mjs         the real thing (after-match.yml)
 */

import { parseArgs } from 'node:util'
import { apiReader } from '../build/author/sources.mjs'
import { createRenderer } from '../build/cards-v2/render.mjs'
import { readLedger } from '../publish/ledger.mjs'
import { matchesForBonus, postBonus } from './after-match-plan.mjs'
import { MAIN_COPY } from './ledger-store.mjs'
import { dryRunOutputs, log, realOutputs } from './outputs.mjs'
import { reopening } from './renderer.mjs'
import { fetchFixtures, fetchPlayers } from './sources.mjs'

const { values: args } = parseArgs({
  options: { due: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, out: { type: 'string' }, now: { type: 'string' }, 'state-dir': { type: 'string' } },
})
if (args.now && !args['dry-run']) throw new Error('--now is for rehearsals; it needs --dry-run.')
const now = args.now ? Date.parse(args.now) : Date.now()
if (Number.isNaN(now)) throw new Error('--now must be an ISO time.')

async function main() {
  const read = apiReader()
  const fixtures = await fetchFixtures(read)
  if (args.due) {
    // main's copy: the same one the watcher's tick reads.
    for (const f of matchesForBonus({ fixtures, ledger: readLedger(MAIN_COPY), now })) console.log(`${f.home}-${f.away}`)
    return
  }
  const outputs = args['dry-run'] ? dryRunOutputs(args.out) : realOutputs(args['state-dir'])
  const ready = matchesForBonus({ fixtures, ledger: outputs.ledger.read(), now })
  log(`bonus: ${ready.map((f) => `${f.home}-${f.away}`).join(', ') || 'no match is ready'}`)
  if (!ready.length) return
  const players = await fetchPlayers(read)
  const renderer = reopening(createRenderer)
  try {
    await postBonus({
      fixtures,
      deps: {
        ...outputs,
        players,
        eventsOf: async (id) => (await read(`/fixtures/${id}/events`)).players,
        render: (source) => renderer.draw(source, 'jpeg'),
        clock: { now: () => now },
        log,
      },
    })
    // So the tick, which reads main, does not start this job again for the same match.
    await outputs.ledger.syncMain()
  } finally {
    await renderer.close()
  }
}

main().catch((err) => {
  console.error(err.stack ?? err.message)
  process.exit(1)
})
