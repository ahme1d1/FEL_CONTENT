/** Whether it is time for another look at who can play. Pure, so the switch can be tested. */

import { cairoHour } from '../live/after-match-plan.mjs'

/** A little under the half hour, so a tick that comes a minute early is not wasted. */
const APART_MS = 27 * 60_000
const OPENS_AT_HOUR = 10

export function shouldLook({ mode, runs, now }) {
  if (!['on', 'dry'].includes(mode) || cairoHour(now) < OPENS_AT_HOUR) return false
  return !runs.some((r) => r.status !== 'completed' || now - Date.parse(r.createdAt) < APART_MS)
}
