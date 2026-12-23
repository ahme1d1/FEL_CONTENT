/**
 * The watcher: read each match, ask detect.mjs what that means, and do it.
 *
 * Everything outside this file comes in through `deps` (the page reader, the browser, Facebook, the
 * ledger, Telegram, the clock), so a whole evening runs in a test in milliseconds and a dry run is
 * this same code with a publisher that posts nothing.
 *
 * Matches are read together and acted on one at a time, so two goals in the same minute never race
 * for the ledger.
 */

import { cancelledCaption, correctedCaption, fullTimeCaption, fullTimeCard, goalCaption, goalCard } from '../build/author/cards-v2-live.mjs'
import { cairoDateOf } from '../build/author/slots.mjs'
import { record } from '../publish/ledger.mjs'
import { decide, fullTimeId } from './detect.mjs'
import { findPlayer } from './players.mjs'
import { matchesToWatch } from './schedule.mjs'

const READ_EVERY_MS = 45_000
/** Something moved and needs a second read to confirm it. */
const CONFIRM_AFTER_MS = 10_000
const OUTAGE_ALERT_MS = 5 * 60_000
const UNLISTED_ALERT_MS = 10 * 60_000
/** A goal must stay gone this long before its post is changed. */
const CANCEL_AFTER_MS = 60_000
/** GitHub ends a job at six hours; leaving before that lets the next tick start a fresh one. */
const DEFAULT_MAX_MS = 5.5 * 60 * 60_000

const LEDGER_KIND = { goal: 'liveGoal', penalty: 'livePenalty', own: 'liveOwnGoal' }

const keyOf = ({ home, away }) => `${home}-${away}`
const nameOf = (fixture) => `${fixture.homeClub.short} - ${fixture.awayClub.short}`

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

/** Draw, claim, save the claim, post, record. The order is the duplicate protection. */
async function putUp({ id, source, caption, details, fixture, deps, alert }) {
  const { ledger, render, publish, log } = deps
  let image
  try {
    image = await render(source)
  } catch (err) {
    log(`  ${id}: the card did not draw: ${err.message}`)
    await alert.once(`draw:${id}`, `FEL live: a card for ${nameOf(fixture)} did not draw (${err.message}). Trying again until the goal is too old to post.`)
    return
  }

  ledger.append(record(id, 'claimed'))
  try {
    await ledger.save()
  } catch (err) {
    ledger.append(record(id, 'failed', { reason: `claim not saved: ${err.message}` }))
    await alert.once(`save:${id}`, `FEL live: not posted, because the record could not be saved first (${err.message}). Match: ${nameOf(fixture)}. Post by hand if you want it:\n${caption}`)
    return
  }

  try {
    const { postId, remoteId } = await publish({ id, caption, image })
    ledger.append(record(id, 'published', { postId, remoteId, ...details }))
    log(`  POSTED ${id} (${postId})`)
  } catch (err) {
    log(`  ${id}: ${err.message}`)
    if (err.refused) {
      ledger.append(record(id, 'failed', { reason: err.message }))
      await alert.once(`post:${id}`, `FEL live: Facebook refused a post for ${nameOf(fixture)}: ${err.message}. Nothing went up.`)
    } else {
      await alert.once(`post:${id}`, `FEL live: a post for ${nameOf(fixture)} may or may not be on the page (${err.message}). Please check the page; it will not be sent again.`)
    }
  }
}

async function amendPost({ action, fixture, caption, state, extra, told, deps, alert }) {
  const { ledger, amend, log } = deps
  let outcome = 'The caption on that post now says so.'
  try {
    await amend({ postId: action.postId, caption })
  } catch (err) {
    outcome = `The caption could NOT be changed (${err.message}), so please edit it by hand.`
  }
  // Recorded either way: retrying every read would not fix a refusal, and the alert asks a person.
  ledger.append(record(action.id, state, extra))
  log(`  ${state.toUpperCase()} ${action.id}: ${outcome}`)
  await alert.once(`${state}:${action.id}:${JSON.stringify(extra)}`, `FEL live: ${told} ${outcome} The picture cannot be changed; delete the post if you prefer.\nhttps://www.facebook.com/${action.postId}`)
}

async function perform({ action, fixture, current, deps, alert }) {
  const { ledger, players, log } = deps
  if (action.type === 'skip') {
    ledger.append(record(action.id, 'skipped', { reason: action.reason }))
    log(`  SKIPPED ${action.id}: ${action.reason}`)
    return
  }
  if (action.type === 'fullTime') {
    if (!action.withScorers) await alert.once(`scorers:${action.id}`, `FEL live: ${nameOf(fixture)} ended and FilGoal's scorers do not add up to the score, so the result card goes out without them.`)
    const input = { fixture, match: current, withScorers: action.withScorers, players }
    return putUp({ id: action.id, source: fullTimeCard(input), caption: fullTimeCaption(input), details: { kind: 'fullTime' }, fixture, deps, alert })
  }
  if (action.type === 'cancel') {
    return amendPost({
      action, fixture, caption: cancelledCaption({ fixture, homeScore: action.homeScore, awayScore: action.awayScore }),
      state: 'cancelled', extra: {}, told: `a goal in ${nameOf(fixture)} was cancelled after we posted it.`, deps, alert,
    })
  }

  const input = { ...action, fixture, player: findPlayer(players, action.goal) }
  const scorer = { playerId: action.goal.playerId, kind: action.goal.kind }
  if (action.type === 'correct') {
    return amendPost({
      action, fixture, caption: correctedCaption(input),
      state: 'corrected', extra: { scorer }, told: `FilGoal changed the scorer of a goal in ${nameOf(fixture)} to ${action.goal.name}.`, deps, alert,
    })
  }
  return putUp({
    id: action.id, source: goalCard(input), caption: goalCaption(input),
    details: { kind: LEDGER_KIND[action.goal.kind], scorer }, fixture, deps, alert,
  })
}

/** Cancellations that have stood long enough, and when each one still waiting was first seen. */
function ripeCancellations(actions, missingSince, now) {
  const cancels = actions.filter((a) => a.type === 'cancel')
  const since = new Map(cancels.map((a) => [a.id, missingSince.get(a.id) ?? now]))
  return { since, isRipe: (a) => now - since.get(a.id) >= CANCEL_AFTER_MS }
}

async function readOnce({ fixture, find, reader }) {
  try {
    const id = await find(fixture)
    return id === null ? { unlisted: true } : { current: await reader.match(id) }
  } catch (error) {
    return { error }
  }
}

const fresh = { previous: null, failingSince: null, missingSince: new Map() }

/** One reading of one match, acted on. Returns the match's next state and how long it can wait. */
async function step({ fixture, reading, state, deps, alert }) {
  const { ledger, clock, log } = deps
  const now = clock.now()
  const outage = `outage:${keyOf(fixture)}`

  if (reading.unlisted) {
    if (now - Date.parse(fixture.kickoffAt) >= UNLISTED_ALERT_MS) {
      await alert.once(`unlisted:${keyOf(fixture)}`, `FEL live: FilGoal does not list ${nameOf(fixture)}, so its goals are not being posted. Still looking.`)
    }
    return { state, wait: READ_EVERY_MS }
  }
  if (reading.error) {
    const failingSince = state.failingSince ?? now
    log(`  ${keyOf(fixture)}: ${reading.error.message}`)
    if (now - failingSince >= OUTAGE_ALERT_MS) {
      await alert.once(outage, `FEL live: FilGoal could not be read for five minutes (${reading.error.message}). Goals in ${nameOf(fixture)} are not being posted.`)
    }
    return { state: { ...state, failingSince }, wait: READ_EVERY_MS }
  }
  await alert.clear(outage, `FEL live: FilGoal can be read again. ${nameOf(fixture)} is being followed.`)

  const { current } = reading
  const { actions, pending } = decide({ gameweek: fixture.gw, previous: state.previous, current, ledger: ledger.read(), now })
  const { since, isRipe } = ripeCancellations(actions, state.missingSince, now)
  const due = actions.filter((a) => a.type !== 'cancel' || isRipe(a))
  for (const action of due) await perform({ action, fixture, current, deps, alert })
  if (due.length) await saveOutcome({ ledger, log, alert, fixture, matchOver: due.some((a) => a.id === fullTimeId(fixture.gw, fixture)) })

  return {
    state: { previous: current, failingSince: null, missingSince: since },
    wait: pending || since.size ? CONFIRM_AFTER_MS : READ_EVERY_MS,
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

  while (clock.now() - startedAt < maxMs) {
    const active = matchesToWatch({ fixtures, ledger: ledger.read(), now: clock.now() })
    if (!active.length) {
      log('No match is on or about to start.')
      return
    }
    const readings = []
    // One match is looked up at a time, so an unknown day page is fetched once and not once per match.
    for (const fixture of active) readings.push(await readOnce({ fixture, find, reader }))

    const waits = []
    for (const [i, fixture] of active.entries()) {
      const { state, wait } = await step({ fixture, reading: readings[i], state: states.get(keyOf(fixture)) ?? fresh, deps, alert })
      states.set(keyOf(fixture), state)
      waits.push(wait)
    }
    await clock.sleep(Math.min(...waits))
  }
  log('Leaving before the job limit; the next tick starts a new watcher.')
}
