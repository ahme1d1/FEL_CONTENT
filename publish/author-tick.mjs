#!/usr/bin/env node
/** publish.yml's five-minute tick, for the authoring pass: start author.yml when GitHub has skipped it. */

import { apiReader } from '../build/author/sources.mjs'
import { MAIN_COPY } from '../live/ledger-store.mjs'
import { gh } from '../live/now.mjs'
import { matchesToWatch } from '../live/schedule.mjs'
import { fetchFixtures } from '../live/sources.mjs'
import { cardsAreOwed, shouldStartAuthor } from './author-tick-plan.mjs'
import { readLedger } from './ledger.mjs'

const WORKFLOW = 'author.yml'

try {
  const now = Date.now()
  const fixtures = await fetchFixtures(apiReader())
  const matches = matchesToWatch({ fixtures, ledger: readLedger(MAIN_COPY), now })
  const isOwed = cardsAreOwed({ fixtures, ledger: readLedger('publish/ledger.jsonl'), now })
  const runs = JSON.parse(gh('run', 'list', '--workflow', WORKFLOW, '--limit', '20', '--json', 'createdAt,status,conclusion'))
  if (shouldStartAuthor({ runs, matches, now, isOwed })) {
    gh('workflow', 'run', WORKFLOW, '--ref', 'main')
    console.log(isOwed ? 'Tonight’s results or table are still to be drawn, so an authoring pass was started.' : 'No authoring pass has worked in the last two hours, so one was started.')
  } else {
    console.log('No authoring pass is needed now.')
  }
} catch (err) {
  // The next tick asks again in five minutes; author.yml's own failures raise their own alarm.
  console.log(`::warning::Could not check the authoring pass this time: ${err.message}`)
}
