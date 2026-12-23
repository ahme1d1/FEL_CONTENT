/**
 * Who made each goal.
 *
 * FilGoal gives the goal, the minute and the whistle, but no assists. Yallakora's match page lists
 * them («علي سليمان (ياسين الملاح)»): every one of GW12's first ten matched our own final data. It is
 * the second opinion only. Its minutes run up to three off, and nothing here decides whether a goal
 * is posted: if this page is late, wrong or down, the goal goes out without its assist.
 *
 * An assist for winning a penalty is a fantasy rule, not something a match page lists, so it is not here.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cairoDateOf } from '../build/author/slots.mjs'

const YALLAKORA = 'https://www.yallakora.com'
const { yallakora: CLUBS } = JSON.parse(readFileSync(fileURLToPath(new URL('./teams.json', import.meta.url)), 'utf8'))

const TIMEOUT_MS = 15_000
/** The two sites' minutes for one goal; the widest seen is three. */
const MINUTES_APART = 5

/** The page puts the home side on the right, and an own goal under the side it counted for. */
const SIDE = { right: 'home', left: 'away' }

const ENTITIES = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' }
const plain = (html) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:amp|quot|#39|lt|gt|nbsp);/g, (e) => ENTITIES[e])
    .replace(/\s+/g, ' ')
    .trim()

function clubOf(html, team) {
  const id = html.match(new RegExp(`class="team ${team}">[\\s\\S]*?/team/(\\d+)/`))?.[1]
  if (!id) throw new Error('Yallakora: the page layout is not what we read; no teams found.')
  if (!CLUBS[id]) throw new Error(`Yallakora team ${id} is not in live/teams.json.`)
  return CLUBS[id]
}

function toGoal([, side, , body]) {
  const assist = body.match(/<span class="assister">\s*\(([^)]*)\)/)?.[1]
  return {
    minute: Number.parseInt(body.match(/class="min">\s*(\d+)/)?.[1], 10),
    side: SIDE[side],
    scorer: plain(body.replace(/<div class="min">[\s\S]*?<\/div>/, '').replace(/<span class="assister">[\s\S]*?<\/span>/, '')),
    assist: assist ? plain(assist) : null,
  }
}

/** @returns {{home: string, away: string, goals: Array<{minute: number, side: string, scorer: string, assist: string|null}>}} */
export function parseGoals(html) {
  const [home, away] = [clubOf(html, 'teamA'), clubOf(html, 'teamB')]
  const goals = [...html.matchAll(/<li class="(left|right) (goal|penIn)\b[^"]*">([\s\S]*?)<\/li>/g)].map(toGoal)
  return { home, away, goals: goals.filter((g) => Number.isFinite(g.minute)).sort((a, b) => a.minute - b.minute) }
}

/**
 * The assist for one of our goals. Matched by its place on its side, not by name, because the two
 * sites spell «رودولف مينساه» differently. `listed` is false while they have not typed the goal yet.
 */
export function assistFor({ goal, number, listed }) {
  const twin = listed.filter((g) => g.side === goal.side)[number - 1]
  const minute = goal.minute.split('+').reduce((sum, part) => sum + Number.parseInt(part, 10), 0)
  if (!twin || Math.abs(twin.minute - minute) > MINUTES_APART) return { listed: false, assist: null }
  return { listed: true, assist: twin.assist }
}

const slashed = (cairoDate) => {
  const [year, month, day] = cairoDate.split('-')
  return `${month}/${day}/${year}`
}

/** @returns {(fixture: object) => Promise<object[]>} the goals listed for a fixture; [] if the site does not carry it */
export function assistReader({ fetchFn = fetch } = {}) {
  const get = async (path) => {
    const res = await fetchFn(`${YALLAKORA}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) throw new Error(`GET ${path} from Yallakora failed: HTTP ${res.status}`)
    return res.text()
  }
  const paths = new Map()
  const known = new Set()

  const learn = async (cairoDate, wanted) => {
    const day = await get(`/matches-center?date=${slashed(cairoDate)}`)
    const links = new Set([...day.matchAll(/href="(\/egyptian-league\/\d+\/match\/\d+\/)/g)].map((m) => m[1]))
    for (const link of links) {
      if (known.has(link)) continue
      const { home, away, goals } = parseGoals(await get(`${link}x`))
      known.add(link)
      paths.set(`${home}-${away}`, link)
      if (`${home}-${away}` === wanted) return goals
    }
    return []
  }

  return async (fixture) => {
    const key = `${fixture.home}-${fixture.away}`
    const path = paths.get(key)
    return path ? parseGoals(await get(`${path}x`)).goals : learn(cairoDateOf(fixture.kickoffAt), key)
  }
}
