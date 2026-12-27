#!/usr/bin/env node
/** publish.yml's five-minute tick, for the posts after a match: start the job when a bonus card, or a post about the round, is ready. AFTER_MATCH_POSTS is the switch: `on`, `dry` or off. */

import { apiReader } from '../build/author/sources.mjs'
import { readLedger } from '../publish/ledger.mjs'
import { matchesForBonus } from './after-match-plan.mjs'
import { readyClubStar } from './club-star.mjs'
import { MAIN_COPY } from './ledger-store.mjs'
import { gh } from './now.mjs'
import { readyRoundPosts } from './round-night.mjs'
import { fetchFixtures } from './sources.mjs'
import { planTick } from './tick-plan.mjs'

const WORKFLOW = 'after-match.yml'
const mode = process.env.AFTER_MATCH_POSTS ?? ''

async function ready() {
  try {
    const read = apiReader()
    const input = { fixtures: await fetchFixtures(read), ledger: readLedger(MAIN_COPY), now: Date.now() }
    const matches = matchesForBonus(input).map((f) => `${f.home}-${f.away}`)
    const round = await readyRoundPosts({ ...input, scheduled: readLedger('publish/ledger.jsonl'), read, log: console.log })
    const star = await readyClubStar({ ...input, read, log: console.log })
    return [...matches, ...star.map((p) => p.id), ...round.map((p) => p.id)]
  } catch (err) {
    console.log(`::warning::Could not read the fixtures, so no post after a match was started this time: ${err.message}`)
    return []
  }
}

const posts = mode === 'on' || mode === 'dry' ? await ready() : []
const runs = posts.length ? JSON.parse(gh('run', 'list', '--workflow', WORKFLOW, '--limit', '20', '--json', 'databaseId,status,displayTitle')) : []
const { start } = planTick({ mode, matches: posts, runs, job: 'Bonus' })
console.log(`AFTER_MATCH_POSTS=${mode || 'unset'}; ready: ${posts.join(', ') || 'nothing'}`)
if (start) {
  gh('workflow', 'run', WORKFLOW, '--ref', 'main', '-f', `dry_run=${start === 'dry'}`)
  console.log(`Started the after-match posts (${start}).`)
}
