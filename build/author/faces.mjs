/**
 * The photos a card needs and its builder does not send.
 *
 * Builders say who and what; which face goes with it is one rule for every card, so it lives here and
 * runs on the finished source: in plan.mjs for the scheduled posts and in live/actions.mjs for the live
 * ones. Pure over (source, players). A man who cannot be found keeps `photo: null`, and the template
 * hangs his club's shirt; a face is never guessed.
 */

/** Spelling that the data itself mixes: «أحمد» and «احمد» are one name. */
const plainName = (name) => String(name ?? '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim()

function photoFinder(players) {
  return (man) => {
    if (man.photo) return man.photo
    const own = players.filter((p) => p.club === man.club)
    const name = plainName(man.name)
    const exact = own.filter((p) => plainName(p.name) === name)
    // A pitch shortens long names to one word; it is him only when one man of the club fits.
    const fits = exact.length ? exact : own.filter((p) => plainName(p.name).split(' ').includes(name))
    return fits.length === 1 ? (fits[0].photoUrl ?? null) : null
  }
}

/** The face of a club for a match card: its most picked outfield player who can play. */
function clubFace(players) {
  return (club) =>
    players
      .filter((p) => p.club === club && p.photoUrl && p.pos !== 'GK' && (p.newsStatus ?? 'AVAILABLE') === 'AVAILABLE')
      .reduce((best, p) => (best && best.sel >= p.sel ? best : p), null)?.photoUrl ?? null
}

const bothSides = (faceOf) => (f) => ({ ...f, homePhoto: faceOf(f.home), awayPhoto: faceOf(f.away) })

const FIXTURES = (data, { faceOf }) => ({ ...data, fixtures: data.fixtures.map(bothSides(faceOf)) })
const LINES = (data, { photoOf }) => ({ ...data, lines: data.lines.map((line) => line.map((p) => ({ ...p, photo: photoOf(p) }))) })
const ROWS = (data, { photoOf }) => ({ ...data, rows: data.rows.map((p) => ({ ...p, photo: photoOf(p) })) })

const NEEDS_FACES = {
  V2_MATCHDAY: FIXTURES,
  V2_RESULTS: FIXTURES,
  V2_BUILD_UP: FIXTURES,
  V2_GOLDEN_MATCH: (data, { faceOf }) => ({ ...data, rows: data.rows.map(bothSides(faceOf)) }),
  V2_PREVIEW: (data, { faceOf }) => ({ ...data, home: { ...data.home, photo: faceOf(data.home.club) }, away: { ...data.away, photo: faceOf(data.away.club) } }),
  V2_TEAM_OF_WEEK: LINES,
  V2_WINNER: LINES,
  V2_TOP_PLAYERS: ROWS,
  V2_CLUB_REPORT: ROWS,
  V2_ROUND_NUMBERS: (data, { photoOf }) => (data.topPlayer ? { ...data, topPlayer: { ...data.topPlayer, photo: photoOf(data.topPlayer) } } : data),
}

/** @returns the same source with its photos in, or the source itself when it needs none */
export function withFaces(source, players) {
  const add = source?.engine === 'v2' ? NEEDS_FACES[source.card] : null
  if (!add || !players?.length) return source
  return { ...source, data: add(source.data, { photoOf: photoFinder(players), faceOf: clubFace(players) }) }
}
