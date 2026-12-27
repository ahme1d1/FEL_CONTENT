/**
 * The posts about one big club. Before a deadline: who is out, so the men who own them can change them in
 * time. On a day it plays: its last five results. In a break: its scorers and its next matches. Our fixtures
 * are the league's only, and Ahly and Zamalek play in Africa too, so every one of these says «في الدوري».
 */

import { LINEUP_CLUBS } from '../../live/schedule.mjs'
import { forClub } from './cards-v2-live.mjs'
import { cairoDate, cairoDay, gameweekLabel, inlineClock, kickoffTime } from './labels.mjs'
import { cardName } from './names.mjs'
import { beforeDeadline, roundsPlayed } from './offday-builders.mjs'
import { addCairoDays, cairoDateOf } from './slots.mjs'

const NAME = { maxChars: 18 }
const MAX_ROWS = 4
/** Below this share of teams a name helps nobody, and a list of reserves hides the one who matters. */
const MIN_OWNED_PERCENT = 1

/** Our own news text says it in a sentence; the card has room for two or three words of it. */
const REASONS = [
  [/الإنذار التالت/, () => 'الإنذار التالت'],
  [/موقوف (\d+ ماتشات)/, (m) => m[1]],
  [/الطرد/, () => 'طرد'],
  [/^إصابة في ([^.،]+)/, (m) => m[1].trim()],
  [/^(?!مصاب|موقوف)([^.،]{3,22})[.،]/, (m) => m[1].trim()],
]

export function reasonOf(news) {
  for (const [pattern, words] of REASONS) {
    const found = pattern.exec(news ?? '')
    if (found) return words(found)
  }
  return ''
}

export function clubAbsentV2Card({ gameweek, club, players }) {
  const out = (players ?? [])
    .filter((p) => p.club === club && ['INJURED', 'SUSPENDED'].includes(p.newsStatus) && p.sel >= MIN_OWNED_PERCENT)
    .toSorted((a, b) => b.sel - a.sel)
    .slice(0, MAX_ROWS)
  if (!out.length) throw new Error(`${club} is missing nobody many own`)
  return {
    card: 'V2_CLUB_ABSENT',
    engine: 'v2',
    slug: `absent-${club.toLowerCase()}`,
    data: {
      club,
      clubName: out[0].clubShort,
      label: gameweekLabel(gameweek),
      rows: out.map((p) => ({ name: cardName(p.name, NAME), club, photo: p.photoUrl ?? null, status: p.newsStatus, why: reasonOf(p.news) })),
    },
  }
}

/** The club's match of the round, or null when it has none or it was put off. */
export const matchOf = (club, fixtures) => (fixtures ?? []).find((f) => (f.home === club || f.away === club) && f.status !== 'POSTPONED') ?? null

/* ── form, scorers, next matches ── */

const FORM_MATCHES = 5
const SCORER_ROWS = 4
const NEXT_MATCHES = 4

const plays = (club) => (f) => f.home === club || f.away === club
/** The match as this club sees it: the other side's code and name, and which goals are its own. */
export const seenBy = (club, f) =>
  f.home === club
    ? { opponent: f.away, opponentName: f.awayClub.short, own: f.homeScore, theirs: f.awayScore }
    : { opponent: f.home, opponentName: f.homeClub.short, own: f.awayScore, theirs: f.homeScore }
const resultOf = ({ own, theirs }) => (own > theirs ? 'W' : own < theirs ? 'L' : 'D')
const nameOfClub = (club, fixture) => (fixture.home === club ? fixture.homeClub.short : fixture.awayClub.short)
const v2 = (card, slug, club, data) => ({ card, engine: 'v2', slug: `${slug}-${club.toLowerCase()}`, data: { club, ...data } })

/** The last five results of a club that plays today, newest first. */
export function clubFormV2Card({ club, today, seasonFixtures }) {
  const match = matchOf(club, today)
  if (!match) throw new Error(`${club} does not play today`)
  const done = (seasonFixtures ?? [])
    .filter((f) => plays(club)(f) && f.status === 'FINISHED' && f.kickoffAt < match.kickoffAt)
    .toSorted((a, b) => b.kickoffAt.localeCompare(a.kickoffAt))
    .slice(0, FORM_MATCHES)
  if (done.length < FORM_MATCHES) throw new Error(`${club} has only ${done.length} results so far`)
  return v2('V2_CLUB_FORM', 'form', club, {
    label: gameweekLabel(match.gw),
    clubName: nameOfClub(club, match),
    next: seenBy(club, match).opponentName,
    rows: done.map((f) => {
      const seen = seenBy(club, f)
      return { opponent: seen.opponent, opponentName: seen.opponentName, round: gameweekLabel(f.gw), score: `${seen.own} - ${seen.theirs}`, result: resultOf(seen) }
    }),
  })
}

/**
 * What a man did for this club, or null. `club` on a season row is where he is now, so a January
 * signing would bring his autumn goals along; `byClub` says whose they were. An API without it yet
 * is read the old way.
 */
function shareFor(club, stats) {
  if (!stats.byClub) return stats.club === club ? stats : null
  const share = stats.byClub.find((s) => s.club === club)
  return share ? { ...stats, goals: share.goals, assists: share.assists } : null
}

/** Most goals first, then most assists. Every row has scored: a name with a 0 is not a scorer. */
export function clubScorersV2Card({ club, clubName, after, seasonStats, players }) {
  const byId = new Map((players ?? []).map((p) => [p.id, p]))
  const top = (seasonStats ?? [])
    .map((s) => shareFor(club, s))
    .filter((s) => s !== null && s.goals > 0)
    .toSorted((a, b) => b.goals - a.goals || b.assists - a.assists || b.points - a.points || a.playerId - b.playerId)
    .slice(0, SCORER_ROWS)
  if (top.length < SCORER_ROWS) throw new Error(`${club} has only ${top.length} scorers so far`)
  return v2('V2_CLUB_SCORERS', 'scorers', club, {
    label: `بعد ${after}`,
    clubName,
    rows: top.map((s) => {
      const p = byId.get(s.playerId)
      return { name: cardName(p?.name ?? s.name, NAME), club, photo: p?.photoUrl ?? null, goals: s.goals, assists: s.assists }
    }),
  })
}

/** Fewer points than this and «أعلى نقط» praises a bad night. */
const STAR_MIN_POINTS = 6

/** The club's best man of the match, once the points are in. `points` is the round's players with their points. */
export function clubStarV2Card({ fixture, club, points, players }) {
  const [best] = (points ?? [])
    .filter((p) => p.club === club)
    .toSorted((a, b) => b.points - a.points || b.bonus - a.bonus || a.playerId - b.playerId)
  if (!best || best.points < STAR_MIN_POINTS) throw new Error(`nobody of ${club} has ${STAR_MIN_POINTS} points`)
  const p = (players ?? []).find((x) => x.id === best.playerId)
  return v2('V2_CLUB_REPORT', 'star', club, {
    label: gameweekLabel(fixture.gw),
    clubName: nameOfClub(club, fixture),
    rows: [{ name: cardName(p?.name ?? best.name, NAME), club, photo: p?.photoUrl ?? null, points: best.points }],
  })
}

const comingMatches = (club, seasonFixtures, from) =>
  (seasonFixtures ?? [])
    .filter((f) => plays(club)(f) && f.status !== 'POSTPONED' && Date.parse(f.kickoffAt) > Date.parse(from))
    .toSorted((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))

export function clubNextV2Card({ club, seasonFixtures, from }) {
  const coming = comingMatches(club, seasonFixtures, from).slice(0, NEXT_MATCHES)
  if (coming.length < NEXT_MATCHES) throw new Error(`${club} has only ${coming.length} matches left on the calendar`)
  return v2('V2_CLUB_FIXTURES', 'next', club, {
    label: `من ${gameweekLabel(coming[0].gw)}`,
    clubName: nameOfClub(club, coming[0]),
    rows: coming.map((f) => {
      const { opponent, opponentName } = seenBy(club, f)
      return { opponent, opponentName, round: gameweekLabel(f.gw), day: `${cairoDay(f.kickoffAt)} ${cairoDate(f.kickoffAt)}`, time: kickoffTime(f.kickoffAt) }
    }),
  })
}

/** «جول واحد بس», «جولين بس», «4 أهداف»: how far the second is behind the first. */
function goalGap([first, second, third]) {
  if (first.goals === third.goals) return 'أول تلاتة متساويين في الأهداف 👀'
  const gap = first.goals - second.goals
  if (gap === 0) return 'الأول والتاني متساويين في الأهداف 👀'
  const words = { 1: 'جول واحد بس', 2: 'جولين بس' }[gap] ?? `${gap} ${gap > 10 ? 'هدف' : 'أهداف'}`
  return `الفرق بين الأول والتاني ${words} 🔥`
}

/** Back on the pitch tomorrow or the day after is worth saying; further off, the list is for planning transfers. */
function comesBack(club, { seasonFixtures, publishAt }) {
  const [match] = comingMatches(club, seasonFixtures, publishAt)
  const today = cairoDateOf(publishAt)
  const on = match && cairoDateOf(match.kickoffAt)
  if (on === addCairoDays(today, 1)) return 'هيرجع يلعب في الدوري بكرة ⏰'
  if (on === addCairoDays(today, 2)) return 'هيرجع يلعب في الدوري بعد يومين ⏰'
  return 'ظبّط تبديلاتك عليها ⚽'
}

/** What each club caption adds to its card: a fact the picture does not say. */
export function clubCaptionVars({ source, day, data, publishAt }) {
  const { club, clubName, rows } = source.data ?? {}
  const own = () => ({ forClub: forClub(clubName) })
  if (source.card === 'V2_CLUB_FORM') {
    const match = matchOf(club, day.fixtures)
    return { ...own(), opponent: seenBy(club, match).opponentName, time: inlineClock(kickoffTime(match.kickoffAt)) }
  }
  if (source.card === 'V2_CLUB_SCORERS') return { ...own(), goalGap: goalGap(rows) }
  if (source.card === 'V2_CLUB_FIXTURES') return { ...own(), comesBack: comesBack(club, { seasonFixtures: data.seasonFixtures, publishAt }) }
  return {}
}

const shortOf = (club, clubs) => {
  const found = (clubs ?? []).find((c) => c.id === club)
  if (!found) throw new Error(`no club ${club} in the club list`)
  return found.short
}

/** `clubFormAHL`, `clubScorersZAM`, `clubNextAHL`: these three are for the two clubs most managers support. */
const SEASON_BUILDERS = Object.fromEntries(
  ['AHL', 'ZAM'].flatMap((club) => [
    [`clubForm${club}`, ({ day, data }) => clubFormV2Card({ club, today: day.fixtures, seasonFixtures: data.seasonFixtures })],
    [
      `clubScorers${club}`,
      (ctx) =>
        beforeDeadline(ctx) ??
        clubScorersV2Card({ club, clubName: shortOf(club, ctx.data.clubs), after: roundsPlayed(ctx.window), seasonStats: ctx.data.seasonStats, players: ctx.data.players }),
    ],
    [`clubNext${club}`, (ctx) => beforeDeadline(ctx) ?? clubNextV2Card({ club, seasonFixtures: ctx.data.seasonFixtures, from: ctx.publishAt })],
  ]),
)

/** `clubAbsentZAM`, `clubAbsentAHL`, `clubAbsentPYR`: a calendar entry names the club it is about. */
const ABSENT_BUILDERS = Object.fromEntries(
  [...LINEUP_CLUBS].map((club) => [
    `clubAbsent${club}`,
    ({ window, data }) => {
      if (!matchOf(club, data.fixtures)) throw new Error(`${club} has no match to miss this round`)
      return clubAbsentV2Card({ gameweek: window.gameweek, club, players: data.players })
    },
  ]),
)

export const CLUB_BUILDERS = { ...ABSENT_BUILDERS, ...SEASON_BUILDERS }
