/** The posts about one big club. Before a deadline: who is out, so the men who own them can change them in time. */

import { LINEUP_CLUBS } from '../../live/schedule.mjs'
import { gameweekLabel } from './labels.mjs'
import { cardName } from './names.mjs'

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

/** `clubAbsentZAM`, `clubAbsentAHL`, `clubAbsentPYR`: a calendar entry names the club it is about. */
export const CLUB_BUILDERS = Object.fromEntries(
  [...LINEUP_CLUBS].map((club) => [
    `clubAbsent${club}`,
    ({ window, data }) => {
      if (!matchOf(club, data.fixtures)) throw new Error(`${club} has no match to miss this round`)
      return clubAbsentV2Card({ gameweek: window.gameweek, club, players: data.players })
    },
  ]),
)
