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

const SIDES = { home: 'h', away: 'a' }

const scoreOf = ({ homeScore, awayScore }) => ({ homeScore, awayScore })
const sameScore = (a, b) => a.homeScore === b.homeScore && a.awayScore === b.awayScore
const isSameMiss = (a, b) => a.side === b.side && Math.abs(a.minute - b.minute) <= SAME_MISS_MINUTES

/** The second site gives a minute and no instant, so it is counted from the start of its half. */
function missedAt({ minute }, { first, second }) {
  const [start, played] = second && minute > HALF_MINUTES ? [second, minute - HALF_MINUTES] : [first, minute]
  return start ? Date.parse(start) + played * MINUTE_MS : null
}

/**
 * One kind of incident, matched with its posts.
 *
 * @param {{listed: object[], posts: object[], find: Function, idOf: Function, seenBefore: Function,
 *   at: Function, type: string}} kind
 */
function incidentActions({ listed, posts, find, idOf, seenBefore, at, type, current, now, resultIsOut }) {
  const score = scoreOf(current)
  const matched = new Set()
  const actions = []
  for (const incident of listed) {
    const post = find(incident)
    if (post) {
      matched.add(post.id)
      if (post.state === 'cancelled') actions.push({ type: 'restoreIncident', id: post.id, postId: post.postId, incidentType: type, incident, ...score })
      continue
    }
    const when = at(incident)
    if (resultIsOut || when === null || !seenBefore(incident)) continue
    const id = idOf(incident)
    const isStale = now - when > STALE_MS
    actions.push(isStale ? { type: 'skip', id, reason: `the ${type} is too old to post`, incidentType: type, incident } : { type, id, incident, ...score })
  }
  const gone = posts
    .filter((p) => UP.has(p.state) && !matched.has(p.id))
    .map((p) => ({ type: 'cancelIncident', id: p.id, postId: p.postId, ...score }))
  return [...gone, ...actions]
}

function redActions({ prefix, previous, current, ledger, ...rest }) {
  const posts = postsUnder(ledger, `${prefix}-red-`)
  const idOf = (red) => `${prefix}-red-${red.playerId}-fb-feed`
  return incidentActions({
    ...rest, current, posts, idOf, type: 'red',
    listed: current.reds.filter((r) => r.playerId !== null && r.name),
    find: (red) => posts.find((p) => p.id === idOf(red)),
    seenBefore: (red) => previous.reds.some((r) => r.playerId === red.playerId && r.kind === red.kind),
    at: (red) => Date.parse(red.at),
  })
}

function missActions({ prefix, previous, current, ledger, ...rest }) {
  if (current.misses === null) return []
  const posts = postsUnder(ledger, `${prefix}-pen-`)
  const sidePosts = (side) => posts.filter((p) => p.side === side)
  const find = (miss) => posts.find((p) => isSameMiss(p, miss))
  const fresh = current.misses.filter((m) => !find(m))
  return incidentActions({
    ...rest, current, posts, find, type: 'penaltyMiss',
    listed: current.misses,
    idOf: (miss) => {
      const place = fresh.filter((m) => m.side === miss.side).indexOf(miss) + 1
      return `${prefix}-pen-${SIDES[miss.side]}${sidePosts(miss.side).length + place}-fb-feed`
    },
    seenBefore: (miss) => (previous.misses ?? []).some((m) => isSameMiss(m, miss) && m.name === miss.name),
    at: (miss) => missedAt(miss, current.halves),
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
  return Object.keys(SIDES)
    .filter((side) => LINEUP_CLUBS.has(current[side]) && current.lineups[side] && same(previous.lineups[side], current.lineups[side]))
    .map((side) => ({ type: 'lineup', id: `${prefix}-lineup-${current[side]}-fb-feed`, side, lineup: current.lineups[side] }))
    .filter(({ id }) => postsUnder(ledger, id).length === 0)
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
