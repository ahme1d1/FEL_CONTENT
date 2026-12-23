/**
 * What to post, given two readings of a match and what was already posted.
 *
 * Pure over (previous, current, ledger, clock), like due.mjs and schedule-plan.mjs, so every awkward
 * night can be tested without a match being played.
 *
 * A GOAL IS NAMED BY ITS PLACE IN THE SCORE, not by FilGoal's event id: «the home side's second».
 * Their editors delete and re-enter an event to fix it, which changes the id; keyed on that, one goal
 * would be posted twice. Keyed on its place, a re-entered goal is the same goal, a different scorer
 * is a correction to the same post, and a goal that is gone is a cancellation.
 */

const STALE_GOAL_MS = 10 * 60_000
const STALE_FULL_TIME_MS = 60 * 60_000
/** How long the full-time card waits for FilGoal's scorers to add up to the final score. */
const SCORERS_GRACE_MS = 3 * 60_000

const SIDE_LETTER = { home: 'h', away: 'a' }

const matchPrefix = (gameweek, { home, away }) => `gw${String(gameweek).padStart(2, '0')}-live-${home}-${away}`

export const fullTimeId = (gameweek, match) => `${matchPrefix(gameweek, match)}-ft-fb-feed`

const goalId = (gameweek, match, side, n, revision) =>
  `${matchPrefix(gameweek, match)}-${SIDE_LETTER[side]}${n}${revision > 1 ? `r${revision}` : ''}-fb-feed`

const recordsFor = (ledger, id) => ledger.filter((r) => r.id === id)
const stateOf = (ledger, id) => recordsFor(ledger, id).at(-1)?.state ?? null
const isUp = (state) => state === 'published' || state === 'corrected'

/** The id the side's nth goal uses now: a cancelled goal's number starts a new revision. */
function currentGoalId(gameweek, match, side, n, ledger) {
  let revision = 1
  while (stateOf(ledger, goalId(gameweek, match, side, n, revision)) === 'cancelled') revision += 1
  return goalId(gameweek, match, side, n, revision)
}

const goalsOf = (snapshot, side) => snapshot.goals.filter((g) => g.side === side)

/** The goals listed are the goals scored. While they disagree, somebody is still typing. */
const addsUp = (s) => goalsOf(s, 'home').length === s.homeScore && goalsOf(s, 'away').length === s.awayScore

const sameScorer = (a, b) => a.playerId === b.playerId && a.kind === b.kind

const signature = (s) => JSON.stringify([s.status, s.homeScore, s.awayScore, s.goals.map((g) => [g.side, g.playerId, g.kind])])

function goalActions({ gameweek, previous, current, ledger, now }) {
  const actions = []
  const count = { home: 0, away: 0 }
  for (const goal of current.goals) {
    count[goal.side] += 1
    const n = count[goal.side]
    const before = goalsOf(previous, goal.side)[n - 1]
    if (!goal.name || !before || !sameScorer(before, goal)) continue

    const id = currentGoalId(gameweek, current, goal.side, n, ledger)
    const state = stateOf(ledger, id)
    const details = { id, goal, number: n, homeScore: count.home, awayScore: count.away }
    if (state === null) {
      const isStale = now - Date.parse(goal.at) > STALE_GOAL_MS
      actions.push(isStale ? { type: 'skip', id, reason: `the ${goal.minute} goal is too old to post` } : { type: 'goal', ...details })
      continue
    }
    if (!isUp(state)) continue
    const posted = recordsFor(ledger, id).findLast((r) => r.scorer)
    if (posted && !sameScorer(posted.scorer, goal)) actions.push({ type: 'correct', ...details, postId: postIdOf(ledger, id) })
  }
  return actions
}

const postIdOf = (ledger, id) => recordsFor(ledger, id).findLast((r) => r.postId)?.postId ?? null

function cancelActions({ gameweek, previous, current, ledger }) {
  if (!addsUp(previous)) return []
  const actions = []
  for (const side of ['home', 'away']) {
    const standing = Math.max(goalsOf(previous, side).length, goalsOf(current, side).length)
    for (let n = standing + 1; ; n += 1) {
      const id = currentGoalId(gameweek, current, side, n, ledger)
      const state = stateOf(ledger, id)
      if (state === null) break
      if (isUp(state)) {
        actions.push({ type: 'cancel', id, postId: postIdOf(ledger, id), homeScore: current.homeScore, awayScore: current.awayScore })
      }
    }
  }
  return actions
}

function fullTimeActions({ gameweek, previous, current, ledger, now }) {
  if (previous.status !== 'finished' || current.status !== 'finished') return []
  if (previous.homeScore !== current.homeScore || previous.awayScore !== current.awayScore) return []
  const id = fullTimeId(gameweek, current)
  if (stateOf(ledger, id) !== null) return []

  const age = now - Date.parse(current.endedAt)
  if (age > STALE_FULL_TIME_MS) return [{ type: 'skip', id, reason: 'the match ended over an hour ago' }]
  const withScorers = addsUp(current)
  if (!withScorers && age < SCORERS_GRACE_MS) return []
  return [{ type: 'fullTime', id, withScorers }]
}

/**
 * @param {{gameweek: number, previous: object|null, current: object, ledger: object[], now: number}} input
 * @returns {{actions: object[], pending: boolean}} `pending` asks for the next read sooner: something
 *   moved and is waiting to be confirmed.
 */
export function decide({ gameweek, previous, current, ledger, now }) {
  if (!previous) return { actions: [], pending: current.goals.length > 0 || current.status === 'finished' }

  const input = { gameweek, previous, current, ledger, now }
  const settled = addsUp(current)
  const actions = [
    ...(settled ? cancelActions(input) : []),
    ...(settled ? goalActions(input) : []),
    ...fullTimeActions(input),
  ]
  const pending = !settled || signature(previous) !== signature(current)
  return { actions, pending }
}
