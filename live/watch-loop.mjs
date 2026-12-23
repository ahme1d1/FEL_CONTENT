/**
 * The watcher: read each match, ask detect.mjs and incidents.mjs what that means, and do it.
 *
 * Everything outside this file comes in through `deps` (the page readers, the browser, Facebook, the
 * ledger, Telegram, the clock), so a whole evening runs in a test in milliseconds and a dry run is
 * this same code with a publisher that posts nothing. What each action does is in actions.mjs.
 *
 * Matches are read together and acted on one at a time, so two goals in the same minute never race
 * for the ledger, and trouble with one match never costs another its goals.
 */

import { cairoDateOf } from '../build/author/slots.mjs'
import { closeOrphanClaims, nameOf, perform } from './actions.mjs'
import { decide, fullTimeId } from './detect.mjs'
import { decideIncidents } from './incidents.mjs'
import { isQuietMoment, matchesToWatch } from './schedule.mjs'
import { assistFor } from './yallakora.mjs'

const READ_EVERY_MS = 45_000
/** Something moved and needs a second read to confirm it. */
const CONFIRM_AFTER_MS = 10_000
const OUTAGE_ALERT_MS = 5 * 60_000
const UNLISTED_ALERT_MS = 10 * 60_000
/** How long the listed goals may disagree with the score before a person is told. */
const INCOMPLETE_ALERT_MS = 4 * 60_000
/** A change to a post that is already up must stand this long first; editors fix their own slips. */
const EDIT_AFTER_MS = 60_000
/** How long a goal waits for its assist. */
const ASSIST_WAIT_MS = 2 * 60_000
/** GitHub ends a job at six hours; leaving before that lets the next tick start a fresh one. */
const DEFAULT_MAX_MS = 5.5 * 60 * 60_000
/**
 * After this long it leaves at the first quiet moment instead of waiting for the limit. An early
 * line-up joins the 5:00 PM and 8:00 PM matches into one six-hour watch, and the limit would then cut
 * it off in the middle of the last one.
 */
const HAND_OVER_AFTER_MS = 2 * 60 * 60_000

const EDITS = new Set(['cancel', 'correct', 'restore', 'correctResult', 'cancelIncident', 'restoreIncident', 'correctHalfTime'])

const keyOf = ({ home, away }) => `${home}-${away}`

/** Finds each fixture's FilGoal page, reading any page it has not met only once. */
function matchFinder(reader, log) {
  const known = new Map()
  return async (fixture) => {
    const hit = [...known].find(([, key]) => key === keyOf(fixture))
    if (hit) return hit[0]
    for (const id of await reader.day(cairoDateOf(fixture.kickoffAt))) {
      if (known.has(id)) continue
      try {
        known.set(id, keyOf(await reader.match(id)))
      } catch (err) {
        log(`  could not identify FilGoal match ${id}: ${err.message}`)
        continue
      }
      if (known.get(id) === keyOf(fixture)) return id
    }
    return null
  }
}

/** Says a thing to Telegram once per key, however many reads it stays true. */
function alerter(notify) {
  const told = new Set()
  return {
    once: async (key, text) => {
      if (told.has(key)) return
      told.add(key)
      await notify({ text })
    },
    clear: async (key, text) => {
      if (told.delete(key)) await notify({ text })
    },
  }
}

async function readOnce({ fixture, find, reader }) {
  try {
    const id = await find(fixture)
    return id === null ? { unlisted: true } : { current: await reader.match(id) }
  } catch (error) {
    return { error }
  }
}

/**
 * What the second site says, or null. It is only ever an extra: whatever goes wrong with it, the
 * answer is "it said nothing", which is not the same as "it lists none".
 */
async function readSecondSite({ fixture, reading, deps }) {
  if (!deps.secondSite || !reading.current || reading.current.status === 'other') return null
  try {
    return await deps.secondSite(fixture)
  } catch (err) {
    deps.log(`  no assists or missed penalties for ${keyOf(fixture)} this time: ${err.message}`)
    return null
  }
}

/** Puts each open-play goal's assist on it, by the goal's place on its side. */
function withAssists(goals, listed) {
  const count = { home: 0, away: 0 }
  return goals.map((goal) => {
    count[goal.side] += 1
    return goal.kind === 'goal' ? { ...goal, assist: assistFor({ goal, number: count[goal.side], listed }).assist } : goal
  })
}

/** Goals and result cards name assists. */
function addAssists({ actions, current, page }) {
  const goals = withAssists(current.goals, page?.goals ?? [])
  const place = new Map(current.goals.map((g, i) => [g, goals[i]]))
  return { actions: actions.map((a) => (a.goal ? { ...a, goal: place.get(a.goal) } : a)), current: { ...current, goals } }
}

/** The minute each line-up first showed, so the ninety minutes in schedule.mjs can be corrected. */
function logNewLineups({ fixture, previous, current, now, log }) {
  for (const side of ['home', 'away']) {
    if (!current.lineups[side] || previous?.lineups[side]) continue
    const early = Math.round((Date.parse(fixture.kickoffAt) - now) / 60_000)
    log(`  line-up of ${current[side]} listed ${previous ? '' : 'already, '}${early} min before kickoff`)
  }
}

const actionKey = (a) => [a.type, a.id, a.goal?.playerId, a.homeScore, a.awayScore].join(':')

function waitFor(action, hasAssistSource) {
  if (EDITS.has(action.type)) return EDIT_AFTER_MS
  const mayGetAssist = action.type === 'goal' && action.goal.kind === 'goal' && !action.goal.assist
  return mayGetAssist && hasAssistSource ? ASSIST_WAIT_MS : 0
}

/** Splits what to do now from what must stand a while first, remembering since when each has stood. */
function ripen({ actions, since, now, hasAssistSource }) {
  const standing = new Map(actions.map((a) => [actionKey(a), since.get(actionKey(a)) ?? now]))
  const due = actions.filter((a) => now - standing.get(actionKey(a)) >= waitFor(a, hasAssistSource))
  return { due, standing, isWaiting: due.length < actions.length }
}

const NEW_MATCH = { previous: null, failingSince: null, incompleteSince: null, standing: new Map() }

async function onUnreadable({ fixture, reading, state, deps, alert, now }) {
  if (reading.unlisted) {
    if (now - Date.parse(fixture.kickoffAt) >= UNLISTED_ALERT_MS) {
      await alert.once(`unlisted:${keyOf(fixture)}`, `FEL live: FilGoal does not list ${nameOf(fixture)}, so its goals are not being posted. Still looking.`)
    }
    return { state, wait: READ_EVERY_MS }
  }
  const failingSince = state.failingSince ?? now
  deps.log(`  ${keyOf(fixture)}: ${reading.error.message}`)
  if (now - failingSince >= OUTAGE_ALERT_MS) {
    await alert.once(`outage:${keyOf(fixture)}`, `FEL live: FilGoal could not be read for five minutes (${reading.error.message}). Goals in ${nameOf(fixture)} are not being posted.`)
  }
  return { state: { ...state, failingSince }, wait: READ_EVERY_MS }
}

/** Goals held back because FilGoal's list is unfinished must not be missed in silence. */
async function watchForGaps({ fixture, current, complete, state, alert, now }) {
  if (complete || current.status !== 'live') return null
  const since = state.incompleteSince ?? now
  if (now - since >= INCOMPLETE_ALERT_MS) {
    const score = `${current.homeScore} - ${current.awayScore}`
    await alert.once(`gap:${keyOf(fixture)}:${score}`, `FEL live: ${nameOf(fixture)} is ${score}, but FilGoal has not listed every scorer for four minutes. A goal may be missed; post it by hand if you want it now.`)
  }
  return since
}

/** One reading of one match, acted on. Returns the match's next state and how long it can wait. */
async function step({ fixture, reading, page, state, deps, alert }) {
  const { ledger, clock, log } = deps
  const now = clock.now()
  if (reading.unlisted || reading.error) return onUnreadable({ fixture, reading, state, deps, alert, now })
  await alert.clear(`outage:${keyOf(fixture)}`, `FEL live: FilGoal can be read again. ${nameOf(fixture)} is being followed.`)

  const seen = { ...reading.current, misses: page?.misses ?? null }
  logNewLineups({ fixture, previous: state.previous, current: seen, now, log })
  const input = { gameweek: fixture.gw, previous: state.previous, current: seen, ledger: ledger.read(), now }
  const decision = decide(input)
  const incidents = decideIncidents({ ...input, kickoffAt: fixture.kickoffAt })
  const incompleteSince = await watchForGaps({ fixture, current: seen, complete: decision.complete, state, alert, now })
  const { actions, current } = addAssists({ actions: [...decision.actions, ...incidents.actions], current: seen, page })
  const { due, standing, isWaiting } = ripen({ actions, since: state.standing, now, hasAssistSource: Boolean(deps.secondSite) })

  for (const action of due) {
    try {
      await perform({ action, fixture, current, deps, alert })
    } catch (err) {
      log(`  ${action.id}: ${err.stack ?? err.message}`)
      await alert.once(`broken:${action.id}`, `FEL live: could not handle ${action.type} for ${nameOf(fixture)} (${err.message}). Please check the page.`)
    }
  }
  if (due.length) await saveOutcome({ ledger, log, alert, fixture, matchOver: due.some((a) => a.id === fullTimeId(fixture.gw, fixture)) })

  return {
    state: { previous: seen, failingSince: null, incompleteSince, standing },
    wait: decision.pending || incidents.pending || isWaiting ? CONFIRM_AFTER_MS : READ_EVERY_MS,
  }
}

/**
 * The claims were already saved, so failing here never repeats a live post, and the next save carries
 * these records too. A finished match is the exception worth a message: until main knows its card is
 * up, the evening's results post will go out as well.
 */
async function saveOutcome({ ledger, log, alert, fixture, matchOver }) {
  try {
    await ledger.save({ matchOver })
  } catch (err) {
    log(`  the outcome is recorded here but not saved yet: ${err.message}`)
    if (matchOver) await alert.once(`outcome:${keyOf(fixture)}`, `FEL live: ${nameOf(fixture)} is finished but its record was not saved (${err.message}), so tonight's results post may repeat it.`)
  }
}

export async function watchMatches(deps) {
  const { fixtures, ledger, reader, clock, notify, log, maxMs = DEFAULT_MAX_MS } = deps
  const startedAt = clock.now()
  const find = matchFinder(reader, log)
  const alert = alerter(notify)
  const states = new Map()
  await closeOrphanClaims({ ledger, notify, clock, log })

  while (clock.now() - startedAt < maxMs) {
    const active = matchesToWatch({ fixtures, ledger: ledger.read(), now: clock.now(), followUp: true })
    if (!active.length) {
      log('No match is on or about to start.')
      return
    }
    if (clock.now() - startedAt >= HAND_OVER_AFTER_MS && isQuietMoment({ active, now: clock.now() })) {
      log('Leaving between matches; the next tick starts a fresh watcher.')
      return
    }
    // One match is looked up at a time, so an unknown day page is fetched once and not once per match.
    const readings = []
    for (const fixture of active) readings.push(await readOnce({ fixture, find, reader }))
    // Together, so a slow second site costs the goals one wait and not one per match.
    const pages = await Promise.all(active.map((fixture, i) => readSecondSite({ fixture, reading: readings[i], deps })))

    const waits = []
    for (const [i, fixture] of active.entries()) {
      const { state, wait } = await step({ fixture, reading: readings[i], page: pages[i], state: states.get(keyOf(fixture)) ?? NEW_MATCH, deps, alert })
      states.set(keyOf(fixture), state)
      waits.push(wait)
    }
    await clock.sleep(Math.min(...waits))
  }
  log('Leaving before the job limit; the next tick starts a new watcher.')
}
