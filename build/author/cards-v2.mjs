/**
 * v2 cards: data in, a `source` block out, rendered by build/cards-v2 rather than FEL_WEBSITE's
 * slot tool.
 *
 * A v1 source names numbered slots (`texts: {2: …, 3: …}`) on a prebuilt card per row count. A v2
 * source carries the data itself, so a template lays out any number of rows and there is no slot
 * arithmetic to drift. `engine: 'v2'` is what render-plan and render-manifest route on; a source
 * without it is v1 and renders exactly as before.
 *
 * Builders still refuse what they cannot draw honestly (no fixtures, an unfinished match): a card
 * showing a blank score is worse than no card.
 */

import { cairoDate, cairoDay, cairoHour, clockPeriod, gameweekLabel, kickoffTime } from './labels.mjs'

const MAX_ROWS = 10

function need(list, what) {
  if (!Array.isArray(list) || list.length === 0) throw new Error(`no ${what} to draw`)
  if (list.length > MAX_ROWS) throw new Error(`${list.length} ${what} is more than one card holds (${MAX_ROWS})`)
  return list
}

const side = (f) => ({ home: f.home, homeName: f.homeClub.short, away: f.away, awayName: f.awayClub.short })

/** Today's fixtures: the day, then home · kickoff · away per row. */
export function matchdayV2Card({ gameweek, fixtures }) {
  need(fixtures, 'fixtures')
  const first = fixtures[0].kickoffAt
  return {
    card: 'V2_MATCHDAY',
    engine: 'v2',
    slug: 'matchday',
    data: {
      gameweek: gameweekLabel(gameweek),
      day: cairoDay(first),
      date: cairoDate(first),
      fixtures: fixtures.map((f) => ({
        ...side(f),
        time: kickoffTime(f.kickoffAt),
        period: clockPeriod(cairoHour(f.kickoffAt)),
      })),
    },
  }
}

/** The day's finished matches with both scores. Refuses while any is unplayed. */
export function resultsV2Card({ gameweek, fixtures }) {
  need(fixtures, 'results')
  const unplayed = fixtures.filter((f) => f.status !== 'FINISHED' || f.homeScore == null || f.awayScore == null)
  if (unplayed.length) throw new Error(`${unplayed.length} of ${fixtures.length} fixtures are not finished`)
  const first = fixtures[0].kickoffAt
  return {
    card: 'V2_RESULTS',
    engine: 'v2',
    slug: 'results',
    data: {
      gameweek: gameweekLabel(gameweek),
      day: cairoDay(first),
      date: cairoDate(first),
      fixtures: fixtures.map((f) => ({ ...side(f), homeScore: f.homeScore, awayScore: f.awayScore })),
    },
  }
}
