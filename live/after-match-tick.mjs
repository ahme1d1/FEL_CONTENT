#!/usr/bin/env node
/** publish.yml's five-minute tick, for the bonus post: start the job when a match is ready for it. AFTER_MATCH_POSTS is the switch: `on`, `dry` or off. */

import { apiReader } from '../build/author/sources.mjs'
import { readLedger } from '../publish/ledger.mjs'
import { matchesForBonus } from './after-match-plan.mjs'
import { MAIN_COPY } from './ledger-store.mjs'
import { gh } from './now.mjs'
import { fetchFixtures } from './sources.mjs'
import { planTick } from './tick-plan.mjs'

const WORKFLOW = 'after-match.yml'
const mode = process.env.AFTER_MATCH_POSTS ?? ''

async function ready() {
  try {
    return matchesForBonus({ fixtures: await fetchFixtures(apiReader()), ledger: readLedger(MAIN_COPY), now: Date.now() })
  } catch (err) {
    console.log(`::warning::Could not read the fixtures, so no bonus post was started this time: ${err.message}`)
    return []
  }
}

const matches = mode === 'on' || mode === 'dry' ? await ready() : []
const runs = matches.length ? JSON.parse(gh('run', 'list', '--workflow', WORKFLOW, '--limit', '20', '--json', 'databaseId,status,displayTitle')) : []
const { start } = planTick({ mode, matches, runs, job: 'Bonus' })
console.log(`AFTER_MATCH_POSTS=${mode || 'unset'}; ready: ${matches.map((f) => `${f.home}-${f.away}`).join(', ') || 'no match'}`)
if (start) {
  gh('workflow', 'run', WORKFLOW, '--ref', 'main', '-f', `dry_run=${start === 'dry'}`)
  console.log(`Started the bonus post (${start}).`)
}
