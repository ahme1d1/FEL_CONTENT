#!/usr/bin/env node
/** publish.yml's tick, for availability.yml: one look every half hour from 10:00 AM to midnight. AVAILABILITY is the switch: `on`, `dry` or off. */

import { gh } from '../live/now.mjs'
import { shouldLook } from './tick-plan.mjs'

const WORKFLOW = 'availability.yml'
const mode = process.env.AVAILABILITY ?? ''

try {
  if (shouldLook({ mode, runs: [], now: Date.now() })) {
    const runs = JSON.parse(gh('run', 'list', '--workflow', WORKFLOW, '--limit', '5', '--json', 'createdAt,status'))
    if (shouldLook({ mode, runs, now: Date.now() })) {
      gh('workflow', 'run', WORKFLOW, '--ref', 'main', '-f', `dry_run=${mode === 'dry'}`)
      console.log(`Started a look at who can play (${mode}).`)
    }
  }
} catch (err) {
  // The next tick asks again in five minutes.
  console.log(`::warning::Could not start a look at who can play this time: ${err.message}`)
}
