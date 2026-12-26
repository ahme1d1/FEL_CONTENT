/** A checked story as a card and a caption. */

import { cardName } from '../build/author/names.mjs'
import { findPlayer } from '../live/players.mjs'

const NAME = { maxChars: 18 }
const DESIGN = { card: 'V2_NEWS', engine: 'v2', slug: 'news' }

export function newsCard({ story, players }) {
  const player = story.person ? findPlayer(players, { club: story.club, name: story.person }) : null
  const isQuote = story.kind === 'quote'
  return {
    ...DESIGN,
    data: {
      kind: story.kind,
      club: story.club,
      photo: player?.photoUrl ?? null,
      lines: story.lines.map((l) => String(l).trim().replace(/«\s+/g, '«').replace(/\s+»/g, '»')),
      ...(isQuote ? { who: { name: cardName(player?.name ?? story.person, NAME), role: String(story.role ?? '').trim() } } : {}),
    },
  }
}

export const newsCaption = (story) => String(story.caption).trim()
