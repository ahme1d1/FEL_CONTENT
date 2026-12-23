/**
 * Two posts tied to a match day: the preview of its biggest match, and the deadline story. Approved
 * designs Preview and DeadlineStory on the 2026-12-16 canvas, with their times on the 12-hour clock.
 */

import { kickoffLine } from './cards-v2-engage.mjs'
import { gameweekLabel, hoursUntil, kickoffTime } from './labels.mjs'

const FORM_LENGTH = 3

function need(value, what) {
  if (!value?.length) throw new Error(`no ${what} available yet`)
  return value
}

/** A club's last results, newest first, or null when it has not played enough to fill the row. */
function formOf(club, seasonFixtures) {
  const played = seasonFixtures
    .filter((f) => f.status === 'FINISHED' && (f.home === club || f.away === club))
    .sort((a, b) => b.kickoffAt.localeCompare(a.kickoffAt))
    .slice(0, FORM_LENGTH)
  if (played.length < FORM_LENGTH) return null
  return played.map((f) => {
    const [ours, theirs] = f.home === club ? [f.homeScore, f.awayScore] : [f.awayScore, f.homeScore]
    if (ours === theirs) return 'D'
    return ours > theirs ? 'W' : 'L'
  })
}

/**
 * @param {{gameweek: number, fixtures: object[], standings: object[], seasonFixtures: object[],
 *   predicted?: string[], publishAt: string}} input `fixtures` are the day's own; `predicted` the
 *   matches people were already asked about
 */
export function previewV2Card({ gameweek, fixtures, standings, seasonFixtures, predicted = [], publishAt }) {
  const table = new Map(need(standings, 'league table').map((r, i) => [r.club, { position: i + 1, points: r.pts }]))
  const points = (club) => table.get(club)?.points ?? 0
  const asked = new Set(predicted)
  const [match] = need(fixtures, 'fixtures')
    .filter((f) => f.status === 'SCHEDULED' && f.kickoffAt > publishAt && !asked.has(`${f.home}-${f.away}`))
    .sort((a, b) => points(b.home) + points(b.away) - points(a.home) - points(a.away) || a.kickoffAt.localeCompare(b.kickoffAt))
  if (!match) throw new Error('no match left that day to preview')

  const forms = [match.home, match.away].map((club) => formOf(club, need(seasonFixtures, 'season fixtures')))
  const hasForm = forms.every(Boolean)
  const side = (club, name, i) => ({ club, name, position: table.get(club)?.position ?? null, points: points(club), form: hasForm ? forms[i] : null })
  return {
    card: 'V2_PREVIEW',
    engine: 'v2',
    slug: 'preview',
    data: {
      gameweek: gameweekLabel(gameweek),
      when: kickoffLine(match.kickoffAt),
      time: kickoffTime(match.kickoffAt),
      home: side(match.home, match.homeClub?.short ?? match.home, 0),
      away: side(match.away, match.awayClub?.short ?? match.away, 1),
    },
  }
}

export function deadlineStoryV2Card({ gameweek, deadline, publishAt }) {
  if (Date.parse(publishAt) >= Date.parse(deadline)) throw new Error('the deadline has passed by then')
  return {
    card: 'V2_DEADLINE_STORY',
    engine: 'v2',
    slug: 'deadline-story',
    data: { label: `ديدلاين ${gameweekLabel(gameweek)}`, left: hoursUntil(publishAt, deadline), time: kickoffTime(deadline) },
  }
}
