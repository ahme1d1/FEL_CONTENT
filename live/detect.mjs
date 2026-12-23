/**
 * What to post, given two readings of a match and what was already posted.
 *
 * Pure over (previous, current, ledger, clock), like due.mjs and schedule-plan.mjs, so every awkward
 * night can be tested without a match being played.
 *
 * A GOAL IS RECOGNISED BY WHO AND WHEN, never by FilGoal's event id or its place in the list. Their
 * editors delete and re-enter events, fix a minute, and take goals away for a VAR check and give them
 * back. Each posted goal's scorer and instant are in the ledger; a listed goal that fits one IS that
 * goal, and only one that fits none is new. Counting places instead would rename every later post
 * when an early goal is disallowed.
 */

const MINUTE_MS = 60_000
const STALE_GOAL_MS = 10 * MINUTE_MS
const STALE_FULL_TIME_MS = 60 * MINUTE_MS
/** How long the full-time card waits for FilGoal's scorers to add up to the final score. */
const SCORERS_GRACE_MS = 3 * MINUTE_MS

/** How far a goal's minute may be edited and still be the same goal. */
const SAME_SCORER_MS = 2 * MINUTE_MS
/** Tighter where a mistake is likelier: another man's goal, or a goal already ruled out. */
const DOUBTFUL_MS = MINUTE_MS

const SIDES = { home: 'h', away: 'a' }
/** States that mean the post is on the page. */
export const UP = new Set(['published', 'corrected', 'restored'])

export const matchPrefix = (gameweek, { home, away }) => `gw${String(gameweek).padStart(2, '0')}-live-${home}-${away}`

export const fullTimeId = (gameweek, match) => `${matchPrefix(gameweek, match)}-ft-fb-feed`

/** Everything the ledger says about one post: its last state, and the newest value of each detail. */
function foldRecords(records) {
  return records.reduce((post, r) => ({ ...post, ...r }), {})
}

/** Every post whose id starts with `prefix`, each folded into its newest details. */
export function postsUnder(ledger, prefix) {
  const byId = Map.groupBy(ledger.filter((r) => r.id.startsWith(prefix)), (r) => r.id)
  return [...byId.values()].map(foldRecords)
}

/** Only «-h1-» and «-a1-» are goals: a half-time post is «-ht-», which starts the same way. */
const GOAL_ID = /-[ha](\d+)-fb-feed$/

const postedGoals = (ledger, gameweek, match, side) =>
  postsUnder(ledger, `${matchPrefix(gameweek, match)}-${SIDES[side]}`)
    .filter((p) => GOAL_ID.test(p.id))
    .map((p) => ({ ...p, number: Number(p.id.match(GOAL_ID)[1]) }))

const goalsOf = (snapshot, side) => snapshot.goals.filter((g) => g.side === side)

/** The goals listed are the goals scored. While they disagree, somebody is still typing. */
const addsUp = (s) => goalsOf(s, 'home').length === s.homeScore && goalsOf(s, 'away').length === s.awayScore

const isComplete = (s) => addsUp(s) && s.goals.every((g) => g.name)

const sameScorer = (a, b) => a?.playerId === b?.playerId && a?.kind === b?.kind
const apart = (a, b) => Math.abs(Date.parse(a.at) - Date.parse(b.at))

/** How far apart a listed goal and a posted one are if they can be the same goal, else null. */
const RULES = [
  (goal, post) => (sameScorer(goal, post.scorer) && apart(goal, post) <= (post.state === 'cancelled' ? DOUBTFUL_MS : SAME_SCORER_MS) ? apart(goal, post) : null),
  (goal, post) => (post.state !== 'cancelled' && apart(goal, post) <= DOUBTFUL_MS ? apart(goal, post) : null),
]

/** Pairs listed goals with posted ones, surest first and closest first. */
function pairUp(goals, posts) {
  const pairs = new Map()
  const taken = new Set()
  for (const rule of RULES) {
    const fits = goals
      .flatMap((goal) => posts.map((post) => ({ goal, post, distance: rule(goal, post) })))
      .filter((f) => f.distance !== null)
      .sort((a, b) => a.distance - b.distance)
    for (const { goal, post } of fits) {
      if (pairs.has(goal) || taken.has(post)) continue
      pairs.set(goal, post)
      taken.add(post)
    }
  }
  return { pairs, orphans: posts.filter((p) => !taken.has(p)) }
}

const wasSeen = (previous, goal) => goalsOf(previous, goal.side).some((g) => sameScorer(g, goal) && apart(g, goal) <= SAME_SCORER_MS)

function goalActions({ gameweek, previous, current, ledger, now, resultIsOut }) {
  const books = Object.fromEntries(
    Object.keys(SIDES).map((side) => {
      const posts = postedGoals(ledger, gameweek, current, side)
      return [side, { ...pairUp(goalsOf(current, side), posts), last: Math.max(0, ...posts.map((p) => p.number)) }]
    }),
  )
  const count = { home: 0, away: 0 }
  const fresh = { home: 0, away: 0 }
  const actions = []

  for (const goal of current.goals) {
    count[goal.side] += 1
    if (!goal.name) continue
    const details = { goal, number: count[goal.side], homeScore: count.home, awayScore: count.away }
    const post = books[goal.side].pairs.get(goal)

    if (post) {
      const known = { ...details, id: post.id, postId: post.postId }
      if (post.state === 'cancelled') actions.push({ type: 'restore', ...known })
      else if (UP.has(post.state) && !sameScorer(goal, post.scorer)) actions.push({ type: 'correct', ...known })
      continue
    }
    if (resultIsOut || !wasSeen(previous, goal)) continue
    fresh[goal.side] += 1
    const id = `${matchPrefix(gameweek, current)}-${SIDES[goal.side]}${books[goal.side].last + fresh[goal.side]}-fb-feed`
    const isStale = now - Date.parse(goal.at) > STALE_GOAL_MS
    actions.push(isStale ? { type: 'skip', ...details, id, reason: `the ${goal.minute} goal is too old to post` } : { type: 'goal', ...details, id })
  }

  const score = { homeScore: current.homeScore, awayScore: current.awayScore }
  const cancelled = Object.values(books)
    .flatMap((b) => b.orphans)
    .filter((p) => UP.has(p.state))
    .map((p) => ({ type: 'cancel', id: p.id, postId: p.postId, ...score }))
  return [...cancelled, ...actions]
}

function fullTimeActions({ gameweek, previous, current, now, result }) {
  if (previous.status !== 'finished' || current.status !== 'finished') return []
  if (previous.homeScore !== current.homeScore || previous.awayScore !== current.awayScore) return []
  const id = fullTimeId(gameweek, current)
  const score = { homeScore: current.homeScore, awayScore: current.awayScore }

  if (result) {
    const isWrong = result.homeScore !== score.homeScore || result.awayScore !== score.awayScore
    return UP.has(result.state) && isWrong ? [{ type: 'correctResult', id, postId: result.postId, ...score }] : []
  }
  const age = now - Date.parse(current.endedAt)
  if (age > STALE_FULL_TIME_MS) return [{ type: 'skip', id, reason: 'the match ended over an hour ago' }]
  const withScorers = isComplete(current)
  if (!withScorers && age < SCORERS_GRACE_MS) return []
  return [{ type: 'fullTime', id, withScorers, ...score }]
}

const signature = (s) => JSON.stringify([s.status, s.homeScore, s.awayScore, s.goals.map((g) => [g.side, g.playerId, g.kind])])

/**
 * @param {{gameweek: number, previous: object|null, current: object, ledger: object[], now: number}} input
 * @returns {{actions: object[], pending: boolean, complete: boolean}} `pending` asks for the next read
 *   sooner, because something moved and is waiting to be confirmed; `complete` is false while the goals
 *   listed are not the goals scored, or one has no name.
 */
export function decide({ gameweek, previous, current, ledger, now }) {
  const complete = isComplete(current)
  if (!previous) return { actions: [], pending: current.goals.length > 0 || current.status === 'finished', complete }

  const result = postsUnder(ledger, fullTimeId(gameweek, current))[0] ?? null
  const input = { gameweek, previous, current, ledger, now, result, resultIsOut: result !== null }
  const actions = [...(addsUp(current) ? goalActions(input) : []), ...fullTimeActions(input)]
  return { actions, pending: !addsUp(current) || signature(previous) !== signature(current), complete }
}
