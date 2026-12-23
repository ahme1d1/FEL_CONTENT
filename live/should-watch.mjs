#!/usr/bin/env node
/**
 * Is a match on that needs the watcher? Prints one line per match, or nothing.
 *
 * publish.yml runs this on its five-minute tick and starts live.yml when it prints anything. It reads
 * main's copy of the live ledger, so a match whose result card is up is not started again.
 */

import { apiReader } from '../build/author/sources.mjs'
import { readLedger } from '../publish/ledger.mjs'
import { MAIN_COPY } from './ledger-store.mjs'
import { matchesToWatch } from './schedule.mjs'
import { fetchFixtures } from './sources.mjs'

try {
  const fixtures = await fetchFixtures(apiReader())
  for (const f of matchesToWatch({ fixtures, ledger: readLedger(MAIN_COPY), now: Date.now() })) {
    console.log(`${f.home}-${f.away} ${f.kickoffAt}`)
  }
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
