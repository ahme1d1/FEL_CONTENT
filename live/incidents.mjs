/**
 * What else to post about a match: a red card, a missed penalty, half time, a big club's line-up.
 *
 * Goals and results are detect.mjs's; this follows the same rules for the rest. Pure over (two
 * readings, ledger, clock). Two readings must agree before anything is posted, a post is recognised
 * by the ledger and never made twice, and one that stops being true is corrected.
 *
 * `misses` come from the second site and are null when it could not be read. Null is not "none": it
 * neither posts a miss nor takes one back.
 */

import { UP, fullTimeId, matchPrefix, postsUnder } from './detect.mjs'
import { LINEUP_CLUBS } from './schedule.mjs'

const MINUTE_MS = 60_000
const STALE_MS = 10 * MINUTE_MS
const HALF_MINUTES = 45
/** How far the second site may move a missed penalty's minute and still mean the same one. */
const SAME_MISS_MINUTES = 5
/** Further when the taker is the same man; past this he has missed a second one. */
const SAME_TAKER_MINUTES = 15
/** A red card whose name is being retyped is still the one posted, this close to it. */
const SAME_RED_MS = 3 * MINUTE_MS

const SIDES = { home: 'h', away: 'a' }

const scoreOf = ({ homeScore, awayScore }) => ({ homeScore, awayScore })
const sameScore = (a, b) => a.homeScore === b.homeScore && a.awayScore === b.awayScore
/**
 * Known by its taker or by its minute, because either may be edited. A penalty retaken at once and
 * missed again is therefore one post: one card too few is better than one too many.
 */
const isSameMiss = (a, b) => a.side === b.side && Math.abs(a.minute - b.minute) <= (a.name === b.name ? SAME_TAKER_MINUTES : SAME_MISS_MINUTES)

/** The first of each; an editor can type the same thing in twice. */
const withoutRepeats = (items, isSame) => items.filter((item, i) => items.findIndex((other) => isSame(other, item)) === i)

/** The second site gives a minute and no instant, so it is counted from the start of its half. */
function missedAt({ minute }, { first, second }) {
  const [start, played] = second && minute > HALF_MINUTES ? [second, minute - HALF_MINUTES] : [first, minute]
  return start ? Date.parse(start) + played * MINUTE_MS : null
}

/**
 * One kind of incident, matched with its posts.
 *
 * @param {{type: string, listed: object[], posts: object[], isSame: (incident: object, post: object) => boolean,
 *   isStillThere: (post: object) => boolean, seenBefore: (incident: object) => boolean,
 *   at: (incident: object) => number|null, newId: (incident: object) => string}} input `newId` is
 *   called once for each new post, in order; `isClosed` refuses anything not posted yet
 */
function incidentActions({ type, listed, posts, isSame, isStillThere, seenBefore, at, newId, isClosed = false, current, now }) {
  const score = scoreOf(current)
  const actions = []
  for (const incident of listed) {
    const post = posts.find((p) => isSame(incident, p))
    if (post) {
      if (post.state === 'cancelled') actions.push({ type: 'restoreIncident', id: post.id, postId: post.postId, incidentType: type, incident, ...score })
      continue
    }
    const when = at(incident)
    if (isClosed || when === null || !seenBefore(incident)) continue
    const id = newId(incident)
    const isStale = now - when > STALE_MS
    actions.push(isStale ? { type: 'skip', id, reason: `the ${type} is too old to post`, incidentType: type, incident } : { type, id, incident, ...score })
  }
  const gone = posts
    .filter((p) => UP.has(p.state) && !isStillThere(p))
    .map((p) => ({ type: 'cancelIncident', id: p.id, postId: p.postId, ...score }))
  return [...gone, ...actions]
}

/**
 * A red card is not closed by the result: cards shown at the whistle are typed in minutes later, and
 * the first name can be the wrong one. Its age alone decides, and the watcher leaves soon after.
 */
function redActions({ prefix, previous, current, ledger, ...rest }) {
  const idOf = (red) => `${prefix}-red-${red.playerId}-fb-feed`
  const isSame = (red, post) => post.id === idOf(red)
  const isBeingRetyped = (red, post) => (red.playerId === null || !red.name) && red.side === post.side && Math.abs(Date.parse(red.at) - Date.parse(post.at)) <= SAME_RED_MS
  return incidentActions({
    ...rest, current, isSame, type: 'red',
    posts: postsUnder(ledger, `${prefix}-red-`),
    // A man is sent off once, whatever the page lists him for.
    listed: withoutRepeats(current.reds.filter((r) => r.playerId !== null && r.name), (a, b) => a.playerId === b.playerId),
    isStillThere: (post) => current.reds.some((r) => isSame(r, post) || isBeingRetyped(r, post)),
    seenBefore: (red) => previous.reds.some((r) => r.playerId === red.playerId),
    at: (red) => Date.parse(red.at),
    newId: idOf,
  })
}

const MISS_ID = /-pen-[ha](\d+)-fb-feed$/

function missActions({ prefix, previous, current, ledger, resultIsOut, ...rest }) {
  if (current.misses === null) return []
  const posts = postsUnder(ledger, `${prefix}-pen-`)
  const numbers = (side) => posts.filter((p) => p.side === side).map((p) => Number(p.id.match(MISS_ID)?.[1] ?? 0))
  // Counted up from the last number used and never from the list, or a miss typed in late takes the
  // id of one already posted.
  const last = { home: Math.max(0, ...numbers('home')), away: Math.max(0, ...numbers('away')) }
  return incidentActions({
    ...rest, current, posts, isSame: isSameMiss, type: 'penaltyMiss', isClosed: resultIsOut,
    listed: withoutRepeats(current.misses, isSameMiss),
    isStillThere: (post) => current.misses.some((m) => isSameMiss(m, post)),
    seenBefore: (miss) => (previous.misses ?? []).some((m) => isSameMiss(m, miss) && m.name === miss.name),
    at: (miss) => missedAt(miss, current.halves),
    newId: ({ side }) => `${prefix}-pen-${SIDES[side]}${(last[side] += 1)}-fb-feed`,
  })
}

function halfTimeActions({ prefix, previous, current, ledger, now }) {
  if (!previous.isHalfTime || !current.isHalfTime || !sameScore(previous, current)) return []
  const id = `${prefix}-ht-fb-feed`
  const post = postsUnder(ledger, id)[0]
  if (post) {
    return UP.has(post.state) && !sameScore(post, current) ? [{ type: 'correctHalfTime', id, postId: post.postId, ...scoreOf(current) }] : []
  }
  if (now - Date.parse(current.halfTimeAt) > STALE_MS) return [{ type: 'skip', id, reason: 'half time began over ten minutes ago' }]
  return [{ type: 'halfTime', id, ...scoreOf(current) }]
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function lineupActions({ prefix, previous, current, ledger, now, kickoffAt }) {
  if (now >= Date.parse(kickoffAt)) return []
  const isSettled = (side) => Boolean(current.lineups[side]) && same(previous.lineups[side], current.lineups[side])
  const sides = Object.keys(SIDES)
  const isBig = sides.some((side) => LINEUP_CLUBS.has(current[side]))
  const listed = isBig
    ? sides.filter(isSettled).map((side) => ({ type: 'lineup', id: `${prefix}-lineup-${current[side]}-fb-feed`, side, lineup: current.lineups[side] }))
    : sides.every(isSettled) ? [{ type: 'lineupBoth', id: `${prefix}-lineup-both-fb-feed`, lineups: current.lineups }] : []
  return listed.filter(({ id }) => postsUnder(ledger, id).length === 0)
}

/** What a reading says about everything decided here; two that differ need a third read soon. */
const signature = (s) => JSON.stringify([s.isHalfTime, s.reds.map((r) => [r.playerId, r.kind]), s.misses, s.lineups])

/**
 * @param {{gameweek: number, kickoffAt: string, previous: object|null, current: object, ledger: object[], now: number}} input
 * @returns {{actions: object[], pending: boolean}} `pending` asks for the next read sooner
 */
export function decideIncidents({ gameweek, kickoffAt, previous, current, ledger, now }) {
  if (!previous) return { actions: [], pending: current.isHalfTime || current.reds.length > 0 || Boolean(current.misses?.length) }
  const resultIsOut = postsUnder(ledger, fullTimeId(gameweek, current)).length > 0
  const input = { prefix: matchPrefix(gameweek, current), previous, current, ledger, now, kickoffAt, resultIsOut }
  return {
    actions: [...redActions(input), ...missActions(input), ...halfTimeActions(input), ...lineupActions(input)],
    pending: signature(previous) !== signature(current),
  }
}
