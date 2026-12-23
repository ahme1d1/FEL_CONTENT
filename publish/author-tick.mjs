#!/usr/bin/env node
/** publish.yml's five-minute tick, for the authoring pass: start author.yml when GitHub has skipped it. */

import { gh, matchesOn } from '../live/now.mjs'
import { shouldStartAuthor } from './author-tick-plan.mjs'

const WORKFLOW = 'author.yml'

try {
  const matches = await matchesOn()
  const runs = JSON.parse(gh('run', 'list', '--workflow', WORKFLOW, '--limit', '20', '--json', 'createdAt,status,conclusion'))
  if (shouldStartAuthor({ runs, matches, now: Date.now() })) {
    gh('workflow', 'run', WORKFLOW, '--ref', 'main')
    console.log('No authoring pass has worked in the last two hours, so one was started.')
  } else {
    console.log('No authoring pass is needed now.')
  }
} catch (err) {
  // The next tick asks again in five minutes; author.yml's own failures raise their own alarm.
  console.log(`::warning::Could not check the authoring pass this time: ${err.message}`)
}
