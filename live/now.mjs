/** What the five-minute tick's two scripts share: the GitHub CLI, and which matches are on. */

import { execFileSync } from 'node:child_process'
import { apiReader } from '../build/author/sources.mjs'
import { readLedger } from '../publish/ledger.mjs'
import { MAIN_COPY } from './ledger-store.mjs'
import { matchesToWatch } from './schedule.mjs'
import { fetchFixtures } from './sources.mjs'

export const gh = (...args) => execFileSync('gh', args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString()

/** Throws when our own API does not answer; each caller decides what that means for it. */
export const matchesOn = async () =>
  matchesToWatch({ fixtures: await fetchFixtures(apiReader()), ledger: readLedger(MAIN_COPY), now: Date.now() })
