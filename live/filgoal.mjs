/**
 * Reading a live match from FilGoal.
 *
 * Our own API learns a match about two hours after kickoff, so it cannot drive a goal post. FilGoal's
 * match page carries the whole match as JSON (`viewModelData`): status with exact instants, score,
 * and every event with its player. robots.txt allows /matches/, and a page is read about once a
 * minute per match, the rate the site's own page refreshes itself.
 *
 * It is a website, not a data service, so the shape can change on any day. Everything here throws
 * when the page is not what it expects: "no goals" and "could not read the goals" must never look
 * the same to the watcher.
 *
 * FilGoal lists no assists, so nothing downstream claims one.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { withRetry } from '../publish/retry.mjs'

export const FILGOAL = 'https://www.filgoal.com'

const { filgoal: CLUBS } = JSON.parse(readFileSync(fileURLToPath(new URL('./teams.json', import.meta.url)), 'utf8'))

const TIMEOUT_MS = 20_000

/** FilGoal's own numbers for what happened and where a match stands. */
const GOAL_KINDS = { 1: 'goal', 8: 'penalty', 20: 'own' }
const STATUS_FINISHED = 9
const INDICATOR_LIVE = 2

/** The site's instants are UTC without saying so. */
const utcIso = (stamp) => new Date(`${stamp}Z`).toISOString()

/** The JSON value starting at `start`, found by matching brackets outside strings. */
function jsonAt(text, start) {
  let depth = 0
  let inString = false
  for (let i = start; i < text.length; i += 1) {
    const c = text[i]
    if (inString) {
      if (c === '\\') i += 1
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') inString = true
    else if (c === '{' || c === '[') depth += 1
    else if ((c === '}' || c === ']') && --depth === 0) return JSON.parse(text.slice(start, i + 1))
  }
  throw new Error('unterminated JSON')
}

function matchModel(html, id) {
  for (const m of html.matchAll(/viewModelData\s*=\s*(?=\{)/g)) {
    const model = jsonAt(html, m.index + m[0].length)
    if (model?.Id === id && Array.isArray(model.Events) && model.CurrentMatchStatus) return model
  }
  throw new Error(`FilGoal match ${id}: the page layout is not what we read; no match data found.`)
}

function clubCode(teamId, name) {
  const code = CLUBS[String(teamId)]
  if (!code) throw new Error(`FilGoal team ${teamId} («${name}») is not in live/teams.json.`)
  return code
}

function minuteLabel(event) {
  const extra = event.CalculatedAdditionalTime
  return extra > 0 ? `${event.CalculatedTime}+${extra}'` : `${event.CalculatedTime}'`
}

function toGoal(event, model, home, away) {
  const club = clubCode(event.TeamId, event.TeamName)
  const kind = GOAL_KINDS[event.MatchEventTypeId]
  const scoredFor = kind === 'own' ? (club === home ? away : home) : club
  const half = (model.MatchStatusHistory ?? []).find((s) => s.Id === event.MatchStatusId)
  if (!half) throw new Error(`FilGoal match ${model.Id}: goal ${event.Id} names a half the page layout does not carry.`)
  return {
    kind,
    side: scoredFor === home ? 'home' : 'away',
    club,
    playerId: event.PlayerAId ?? null,
    name: event.PlayerAName?.trim() || null,
    minute: minuteLabel(event),
    at: new Date(Date.parse(utcIso(half.StartAt)) + event.Time * 60_000).toISOString(),
    order: event.Id,
  }
}

const statusOf = ({ MatchStatusId, MatchStatusIndicatorId }) => {
  if (MatchStatusId === STATUS_FINISHED) return 'finished'
  return MatchStatusIndicatorId === INDICATOR_LIVE ? 'live' : 'other'
}

/**
 * One reading of a match.
 *
 * `side` is who the goal COUNTS for; `club` is the scorer's own club. They differ on an own goal,
 * which FilGoal files under the scorer's team.
 */
export function parseMatch(html, id) {
  const model = matchModel(html, id)
  const home = clubCode(model.HomeTeamId, model.HomeTeamName)
  const away = clubCode(model.AwayTeamId, model.AwayTeamName)
  const status = statusOf(model.CurrentMatchStatus)
  const goals = model.Events.filter((e) => e.MatchEventTypeId in GOAL_KINDS)
    .map((e) => toGoal(e, model, home, away))
    .sort((a, b) => a.at.localeCompare(b.at) || a.order - b.order)
    .map(({ order, ...goal }) => goal)

  return {
    filgoalId: id,
    home,
    away,
    status,
    endedAt: status === 'finished' ? utcIso(model.CurrentMatchStatus.StartAt) : null,
    homeScore: model.HomeScore ?? 0,
    awayScore: model.AwayScore ?? 0,
    goals,
  }
}

/** Egyptian league match ids on a day page. The league is the end of every match's own link. */
export function leagueMatchIds(html) {
  const ids = [...html.matchAll(/href="\/matches\/(\d+)\/[^"]*-في-الدوري-المصري"/g)].map((m) => Number(m[1]))
  return [...new Set(ids)]
}

/** @returns {{day: (cairoDate: string) => Promise<number[]>, match: (id: number) => Promise<object>}} */
export function filgoalReader({ fetchFn = fetch, sleep } = {}) {
  const get = (path) =>
    withRetry(
      async () => {
        const res = await fetchFn(`${FILGOAL}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
        if (!res.ok) throw new Error(`GET ${path} from FilGoal failed: HTTP ${res.status}`)
        return res.text()
      },
      { attempts: 2, ...(sleep ? { sleep } : {}) },
    )
  return {
    day: async (cairoDate) => leagueMatchIds(await get(`/matches/?date=${cairoDate}`)),
    match: async (id) => parseMatch(await get(`/matches/${id}`), id),
  }
}
