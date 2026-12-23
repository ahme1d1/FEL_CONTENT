#!/usr/bin/env node
/**
 * publish.yml's five-minute tick, for the match watcher: start it when a match is on, stop it when
 * LIVE_POSTS is switched off or to the other mode.
 */

import { execFileSync } from 'node:child_process'
import { apiReader } from '../build/author/sources.mjs'
import { readLedger } from '../publish/ledger.mjs'
import { MAIN_COPY } from './ledger-store.mjs'
import { matchesToWatch } from './schedule.mjs'
import { fetchFixtures } from './sources.mjs'
import { planTick } from './tick-plan.mjs'

const WORKFLOW = 'live.yml'
const gh = (...args) => execFileSync('gh', args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString()

/** No answer from our API means "ask again in five minutes", not a failed publish; author.yml raises that alarm. */
async function matchesOn() {
  try {
    return matchesToWatch({ fixtures: await fetchFixtures(apiReader()), ledger: readLedger(MAIN_COPY), now: Date.now() })
  } catch (err) {
    console.log(`::warning::Could not read the fixtures, so no watcher was started this time: ${err.message}`)
    return []
  }
}

const mode = process.env.LIVE_POSTS ?? ''
const isOff = mode !== 'on' && mode !== 'dry'
const matches = isOff ? [] : await matchesOn()
const runs = JSON.parse(gh('run', 'list', '--workflow', WORKFLOW, '--limit', '20', '--json', 'databaseId,status,displayTitle'))
const { cancel, start } = planTick({ mode, matches, runs })

console.log(`LIVE_POSTS=${mode || 'unset'}; on now: ${matches.map((f) => `${f.home}-${f.away}`).join(', ') || 'no match'}`)
for (const id of cancel) {
  gh('run', 'cancel', String(id))
  console.log(`Stopped watcher run ${id}.`)
}
if (start) {
  gh('workflow', 'run', WORKFLOW, '--ref', 'main', '-f', `dry_run=${start === 'dry'}`)
  console.log(`Started the watcher (${start}).`)
}
