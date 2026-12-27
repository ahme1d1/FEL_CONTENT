/**
 * Who is out, given everything the two sites and the clubs have said. Pure, so every awkward week can be
 * tested. The owner's rule (2026-12-26): an official statement at once, or two sites that agree; when they
 * disagree nothing changes and he is told.
 */

const HOUR_MS = 3_600_000
/** A claim older than this has been overtaken by a match. */
const CLAIM_LIFE_MS = 5 * 24 * HOUR_MS
const LONG_INJURY = /رباط|كسر|جراح|وتر|غضروف|موسم|شهر|شهور|اسابيع|أسابيع/

const isOut = (state) => state === 'injured' || state === 'suspended'
const STATUS = { injured: 'INJURED', suspended: 'SUSPENDED' }

const upcomingOf = (club, fixtures, now) =>
  fixtures
    .filter((f) => (f.home === club || f.away === club) && f.status !== 'POSTPONED' && f.status !== 'FINISHED' && Date.parse(f.kickoffAt) > now - 3 * HOUR_MS)
    .toSorted((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))

/** The deadline is one hour before a round's first kickoff. */
export const isLocked = (gw, fixtures, now) => {
  const first = Math.min(...fixtures.filter((f) => f.gw === gw && f.status !== 'POSTPONED').map((f) => Date.parse(f.kickoffAt)))
  return Number.isFinite(first) && now >= first - HOUR_MS
}

const countMatches = (n) => (n === 1 ? 'ماتش واحد' : n === 2 ? 'ماتشين' : n <= 10 ? `${n} ماتشات` : `${n} ماتش`)

/** What managers read. Our own words from checked facts, never the model's. */
export function newsText({ state, injury, cause, matches }) {
  if (state === 'suspended') {
    const why = { third_yellow: ' بسبب الإنذار التالت', red: ' بعد الطرد' }[cause] ?? ''
    return `موقوف${matches ? ` ${countMatches(matches)}` : ''}${why}.`
  }
  if (!injury) return 'مصاب، ومش هيلحق الماتش الجاي.'
  return /^(إصابة|اصابة|كسر|مزق|تمزق|شد|جراحة|التهاب|قطع)/.test(injury) ? `${injury}.` : `إصابة في ${injury}.`
}

/** The newest word of each site about one man. */
function latestBySite(claims) {
  return [...claims.toSorted((a, b) => a.at.localeCompare(b.at)).reduce((m, c) => m.set(c.site, c), new Map()).values()]
}

/** The facts of agreeing claims, the fullest of each. */
function merged(claims) {
  const first = (key) => claims.map((c) => c[key]).find((v) => v !== null && v !== undefined) ?? null
  return { state: claims[0].state, injury: first('injury'), cause: first('cause'), matches: first('matches') ?? (first('cause') === 'third_yellow' ? 1 : null), isLong: claims.some((c) => c.isLong) }
}

function verdictOn(claims) {
  const latest = latestBySite(claims)
  const newest = latest.toSorted((a, b) => b.at.localeCompare(a.at))[0]
  // The club's own word stands until something newer says otherwise.
  const official = newest.isOfficial ? newest : null
  if (official) return { kind: 'sure', facts: merged([official]), by: [official] }
  if (latest.length < 2) return { kind: 'one', by: latest }
  if (new Set(latest.map((c) => c.state)).size > 1) return { kind: 'disagree', by: latest }
  return { kind: 'sure', facts: merged(latest), by: latest }
}

/**
 * @param {{claims: object[], players: object[], fixtures: object[], now: number}} input
 * @returns {{changes: object[], disagreements: object[], waiting: object[]}} `changes` to send, each with its sources
 */
export function decide({ claims, players, fixtures, now }) {
  const byId = new Map(players.map((p) => [p.id, p]))
  const fresh = claims.filter((c) => now - Date.parse(c.at) <= CLAIM_LIFE_MS)
  const out = { changes: [], disagreements: [], waiting: [] }
  for (const [playerId, own] of Map.groupBy(fresh, (c) => c.playerId)) {
    const player = byId.get(playerId)
    if (!player) continue
    const current = player.newsStatus ?? 'AVAILABLE'
    const { kind, facts, by } = verdictOn(own)
    const about = { playerId, name: player.name, club: player.club, sel: player.sel, sources: by.map((c) => c.url), said: by.map((c) => `${c.site}: ${c.state}`) }
    if (kind === 'disagree') { out.disagreements.push(about); continue }
    if (kind === 'one') { if ((isOut(by[0].state) ? STATUS[by[0].state] : 'AVAILABLE') !== current) out.waiting.push(about); continue }
    if (facts.state === 'back') {
      // A ban ends by its matches, not by a rumour that he is back.
      if (current === 'INJURED') out.changes.push({ ...about, newsStatus: 'AVAILABLE', news: null, why: 'back' })
      continue
    }
    if (current === STATUS[facts.state]) continue
    const [next, ...later] = upcomingOf(player.club, fixtures, now)
    if (!next) continue
    const missed = facts.state === 'suspended' ? [next, ...later].slice(0, facts.matches ?? 1) : []
    const isLong = facts.isLong || LONG_INJURY.test(facts.injury ?? '')
    // The round is locked, so nobody can act on it, and by the next one he may be fine.
    if (isLocked(next.gw, fixtures, now) && !isLong && missed.length < 2) continue
    out.changes.push({ ...about, newsStatus: STATUS[facts.state], news: newsText(facts), why: kind, ...(missed.length ? { until: missed.at(-1).id } : {}) })
  }
  return out
}

/**
 * Men who can play again: a ban whose last match has been played, and an injured man who has played since.
 *
 * @param {{bans: Array<{playerId: number, until: string}>, injuries: Array<{playerId: number, since: string}>, appearances: Array<{playerId: number, kickoffAt: string, url: string}>, players: object[], fixtures: object[]}} input
 */
export function returns({ bans, injuries, appearances, players, fixtures }) {
  const byId = new Map(players.map((p) => [p.id, p]))
  const isDone = new Set(fixtures.filter((f) => f.status === 'FINISHED').map((f) => f.id))
  const back = (playerId, why, sources) => { const p = byId.get(playerId); return { playerId, name: p.name, club: p.club, sel: p.sel, newsStatus: 'AVAILABLE', news: null, why, sources } }
  const served = bans.filter((b) => byId.get(b.playerId)?.newsStatus === 'SUSPENDED' && isDone.has(b.until)).map((b) => back(b.playerId, 'served', [`https://fantasyeg.com/fixtures/${b.until}`]))
  const played = injuries.flatMap((i) => {
    if (byId.get(i.playerId)?.newsStatus !== 'INJURED') return []
    const seen = appearances.find((a) => a.playerId === i.playerId && a.kickoffAt > i.since)
    return seen ? [back(i.playerId, 'played', [seen.url])] : []
  })
  return [...served, ...played]
}
