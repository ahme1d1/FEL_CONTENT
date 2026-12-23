/**
 * What the watcher does about each thing detect.mjs decides: put a card up, or change the words on
 * one that is already there.
 */

import { cancelledCaption, correctedCaption, fullTimeCaption, fullTimeCard, goalCaption, goalCard } from '../build/author/cards-v2-live.mjs'
import { record } from '../publish/ledger.mjs'
import { findPlayer } from './players.mjs'

const LEDGER_KIND = { goal: 'liveGoal', penalty: 'livePenalty', own: 'liveOwnGoal' }

/** Stamped by the watcher's own clock, which is what decides how long a finished match is followed. */
const stamp = (clock, id, state, extra = {}) => record(id, state, { ts: new Date(clock.now()).toISOString(), ...extra })

export const nameOf = (fixture) => `${fixture.homeClub?.short ?? fixture.home} - ${fixture.awayClub?.short ?? fixture.away}`

/** What makes this goal recognisable later: detect.mjs matches on who and when. */
const goalDetails = ({ goal }) => ({
  kind: LEDGER_KIND[goal.kind],
  scorer: { playerId: goal.playerId, kind: goal.kind },
  at: goal.at,
})

/** Draw, claim, save the claim, post, record. The order is the duplicate protection. */
async function putUp({ id, source, caption, details, fixture, deps, alert }) {
  const { ledger, render, publish, clock, log } = deps
  let image
  try {
    image = await render(source)
  } catch (err) {
    log(`  ${id}: the card did not draw: ${err.message}`)
    await alert.once(`draw:${id}`, `FEL live: a card for ${nameOf(fixture)} did not draw (${err.message}). Trying again until it is too old to post.`)
    return
  }

  ledger.append(stamp(clock, id, 'claimed', details))
  try {
    await ledger.save()
  } catch (err) {
    ledger.append(stamp(clock, id, 'failed', { reason: `claim not saved: ${err.message}` }))
    await alert.once(`save:${id}`, `FEL live: not posted, because the record could not be saved first (${err.message}). Match: ${nameOf(fixture)}. Post by hand if you want it:\n${caption}`)
    return
  }

  try {
    const { postId, remoteId } = await publish({ id, caption, image })
    ledger.append(stamp(clock, id, 'published', { postId, remoteId, ...details }))
    log(`  POSTED ${id} (${postId})`)
  } catch (err) {
    log(`  ${id}: ${err.message}`)
    if (err.refused) {
      ledger.append(stamp(clock, id, 'failed', { reason: err.message }))
      await alert.once(`post:${id}`, `FEL live: Facebook refused a post for ${nameOf(fixture)}: ${err.message}. Nothing went up.`)
    } else {
      ledger.append(stamp(clock, id, 'unconfirmed', { reason: err.message }))
      await alert.once(`post:${id}`, `FEL live: a post for ${nameOf(fixture)} may or may not be on the page (${err.message}). Please check the page; it will not be sent again.`)
    }
  }
}

async function amendPost({ action, caption, state, extra = {}, told, deps, alert }) {
  const { ledger, amend, clock, log } = deps
  let outcome = 'The caption on that post now says so.'
  try {
    await amend({ postId: action.postId, caption })
  } catch (err) {
    outcome = `The caption could NOT be changed (${err.message}), so please edit it by hand.`
  }
  // Recorded either way: retrying every read would not fix a refusal, and the alert asks a person.
  const entry = ledger.append(stamp(clock, action.id, state, extra)) ?? {}
  log(`  ${state.toUpperCase()} ${action.id}: ${outcome}`)
  await alert.once(`${state}:${action.id}:${entry.ts ?? ''}`, `FEL live: ${told} ${outcome} The picture cannot be changed; delete the post if you prefer.\nhttps://www.facebook.com/${action.postId}`)
}

const HANDLERS = {
  skip: ({ action, deps }) => {
    const details = action.goal ? goalDetails(action) : {}
    deps.ledger.append(stamp(deps.clock, action.id, 'skipped', { reason: action.reason, ...details }))
    deps.log(`  SKIPPED ${action.id}: ${action.reason}`)
  },

  goal: ({ action, input, ...rest }) =>
    putUp({ id: action.id, source: goalCard(input), caption: goalCaption(input), details: goalDetails(action), ...rest }),

  fullTime: async ({ action, fixture, current, deps, alert }) => {
    if (!action.withScorers) {
      await alert.once(`scorers:${action.id}`, `FEL live: ${nameOf(fixture)} ended and FilGoal's scorers do not add up to the score, so the result card goes out without them.`)
    }
    const input = { fixture, match: current, withScorers: action.withScorers, players: deps.players }
    const details = { kind: 'fullTime', homeScore: action.homeScore, awayScore: action.awayScore }
    return putUp({ id: action.id, source: fullTimeCard(input), caption: fullTimeCaption(input), details, fixture, deps, alert })
  },

  cancel: ({ action, fixture, ...rest }) =>
    amendPost({ action, caption: cancelledCaption({ fixture, homeScore: action.homeScore, awayScore: action.awayScore }), state: 'cancelled', told: `a goal in ${nameOf(fixture)} was cancelled after we posted it.`, ...rest }),

  restore: ({ action, input, fixture, ...rest }) =>
    amendPost({ action, caption: goalCaption(input), state: 'restored', extra: goalDetails(action), told: `a cancelled goal in ${nameOf(fixture)} was given back.`, ...rest }),

  correct: ({ action, input, fixture, ...rest }) =>
    amendPost({ action, caption: correctedCaption(input), state: 'corrected', extra: goalDetails(action), told: `FilGoal changed the scorer of a goal in ${nameOf(fixture)} to ${action.goal.name}.`, ...rest }),

  correctResult: ({ action, fixture, ...rest }) => {
    const score = { homeScore: action.homeScore, awayScore: action.awayScore }
    return amendPost({ action, caption: fullTimeCaption({ fixture, match: score }), state: 'corrected', extra: score, told: `the final score of ${nameOf(fixture)} changed to ${action.homeScore} - ${action.awayScore} after the result card went up.`, ...rest })
  },
}

export async function perform({ action, fixture, current, deps, alert }) {
  const { players } = deps
  const { goal } = action
  const input = goal && {
    ...action,
    fixture,
    player: findPlayer(players, goal),
    assist: goal.assist ?? null,
    assister: goal.assist ? findPlayer(players, { club: goal.club, name: goal.assist }) : null,
  }
  await HANDLERS[action.type]({ action, input, fixture, current, deps, alert })
}

/** A watcher that died mid-post leaves a claim nobody will ever close. Say so once, and close it. */
export async function closeOrphanClaims({ ledger, notify, clock, log }) {
  const latest = new Map(ledger.read().map((r) => [r.id, r]))
  const open = [...latest.values()].filter((r) => r.state === 'claimed')
  for (const { id } of open) {
    ledger.append(stamp(clock, id, 'unconfirmed', { reason: 'the watcher stopped while posting' }))
    log(`  UNCONFIRMED ${id}: an earlier watcher stopped while posting it`)
    await notify({ text: `FEL live: the watcher stopped while posting ${id}. It may or may not be on the page; please check. It will not be sent again.` })
  }
  if (!open.length) return
  try {
    await ledger.save()
  } catch (err) {
    log(`  not saved yet: ${err.message}`)
  }
}
