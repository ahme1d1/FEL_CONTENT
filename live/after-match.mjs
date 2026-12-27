#!/usr/bin/env node
/**
 * Post the bonus card of every match whose stats are in, and the round's own posts of the night: its ranking,
 * its winner, its top three (round-night.mjs), and the best man of a big club's match (club-star.mjs). Runs for a minute and leaves.
 *
 *   node live/after-match.mjs --due                         one line per post that is ready, or nothing
 *   node live/after-match.mjs --dry-run --out /tmp/bonus    draw the cards, post nothing, save nothing
 *   node live/after-match.mjs --dry-run --now 2026-12-24T21:00:00Z   rehearse a night that has passed
 *   printf '%s' "$FB_PAGE_TOKEN" | node live/after-match.mjs         the real thing (after-match.yml)
 */

import { parseArgs } from 'node:util'
import { apiReader } from '../build/author/sources.mjs'
import { createRenderer } from '../build/cards-v2/render.mjs'
import { readLedger } from '../publish/ledger.mjs'
import { matchesForBonus, postBonus } from './after-match-plan.mjs'
import { readyClubStar } from './club-star.mjs'
import { MAIN_COPY } from './ledger-store.mjs'
import { dryRunOutputs, log, realOutputs } from './outputs.mjs'
import { reopening } from './renderer.mjs'
import { postReady } from './ready-posts.mjs'
import { readyRoundPosts } from './round-night.mjs'
import { fetchFixtures, fetchPlayers } from './sources.mjs'

/** What author.yml handed to Facebook, and for when. */
const SCHEDULED_POSTS = 'publish/ledger.jsonl'

const { values: args } = parseArgs({
  options: { due: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, out: { type: 'string' }, now: { type: 'string' }, 'state-dir': { type: 'string' } },
})
if (args.now && !args['dry-run']) throw new Error('--now is for rehearsals; it needs --dry-run.')
const now = args.now ? Date.parse(args.now) : Date.now()
if (Number.isNaN(now)) throw new Error('--now must be an ISO time.')

async function main() {
  const read = apiReader()
  const fixtures = await fetchFixtures(read)
  const scheduled = readLedger(SCHEDULED_POSTS)
  const readyNow = async (ledger, say) => ({
    matches: matchesForBonus({ fixtures, ledger, now }),
    others: [...(await readyClubStar({ fixtures, ledger, now, read, log: say })), ...(await readyRoundPosts({ fixtures, ledger, scheduled, now, read, log: say }))],
  })
  if (args.due) {
    // main's copy: the same one the watcher's tick reads. Only the names go to stdout, which the workflow reads.
    const { matches, others } = await readyNow(readLedger(MAIN_COPY), console.error)
    for (const f of matches) console.log(`${f.home}-${f.away}`)
    for (const post of others) console.log(post.id)
    return
  }
  const outputs = args['dry-run'] ? dryRunOutputs(args.out) : realOutputs(args['state-dir'])
  const { matches, others } = await readyNow(outputs.ledger.read(), log)
  log(`ready: ${[...matches.map((f) => `${f.home}-${f.away}`), ...others.map((p) => p.id)].join(', ') || 'nothing'}`)
  // Started for a post that is already up: main's copy of the record is behind, so bring it level.
  if (!matches.length && !others.length) return outputs.ledger.syncMain()
  const players = await fetchPlayers(read)
  const renderer = reopening(createRenderer)
  const deps = {
    ...outputs,
    players,
    eventsOf: async (id) => (await read(`/fixtures/${id}/events`)).players,
    render: (source) => renderer.draw(source, 'jpeg'),
    clock: { now: () => now },
    log,
  }
  try {
    await postBonus({ fixtures, deps })
    await postReady({ posts: others, deps })
    // So the tick, which reads main, does not start this job again for the same post.
    await outputs.ledger.syncMain()
  } finally {
    await renderer.close()
  }
}

main().catch((err) => {
  console.error(err.stack ?? err.message)
  process.exit(1)
})
