/**
 * After a match: the men who took the extra points, and nobody else (owner, 2026-12-26). It goes out
 * about 15 minutes after the result card and never replaces it, so it carries no score.
 *
 * «النقاط الإضافية», never «البونص»: that word is retired in copy-rules.json.
 */

import { caption } from './cards-v2-live.mjs'
import { gameweekLabel } from './labels.mjs'
import { cardName } from './names.mjs'

/** Room for a name under a man, when four of them share the card. Measured by rendering it. */
const NAME = { maxChars: 18 }

/** @param {{fixture: object, events: Array<{id: number, name: string, club: string, bonus: number, bps: number}>, players: object[]}} input */
export function bonusCard({ fixture, events, players }) {
  const byId = new Map(players.map((p) => [p.id, p]))
  const men = events
    .filter((e) => e.bonus > 0)
    .toSorted((a, b) => b.bonus - a.bonus || (b.bps ?? 0) - (a.bps ?? 0) || a.id - b.id)
    .map((e) => ({ name: cardName(byId.get(e.id)?.name ?? e.name, NAME), club: e.club, bonus: e.bonus, photo: byId.get(e.id)?.photoUrl ?? null }))
  if (!men.length) throw new Error('no bonus in the stats yet')
  return {
    card: 'V2_BONUS',
    engine: 'v2',
    slug: 'bonus',
    data: {
      label: gameweekLabel(fixture.gw),
      home: fixture.home,
      away: fixture.away,
      homeName: fixture.homeClub.short,
      awayName: fixture.awayClub.short,
      men,
    },
  }
}

export const bonusCaption = ({ fixture }) => caption('bonus', fixture, 0, {})
