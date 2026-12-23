/**
 * What the off-day slate reads: the whole player market, season totals, the overall leaderboard,
 * the last day's price moves, and two facts about the round just played.
 *
 * One `/players` read of the full market serves six cards (injuries, differentials, most selected,
 * best picks, comparison, quiz). The whole season's fixtures are read for each club's last three results. The API has dedicated `/players/injuries` and `/differentials`
 * routes, but filtering the list we already hold costs nothing and is one request instead of five
 * against an API we do not pay for.
 *
 * Every read goes through `take`, so an endpoint that is missing or not ready costs the cards that
 * wanted it and nothing else: a skipped card is named in the run's skip list, never a failed pass.
 */

/** The whole market fits one page: 714 active players on 2026-12-16, and the API caps a page at 1000. */
const MARKET_PAGE = 1000

/** Leaderboard rows on the card. */
const BOARD_ROWS = 5

/** A paginated payload nests the rows one level down; a plain one does not. */
const rows = (data) => (Array.isArray(data) ? data : (data?.data ?? []))

/** The API serves photos site-absolute; a card renders elsewhere and needs the full URL. */
export const absolutePhoto = (href, apiBase) =>
  !href ? null : /^https?:\/\//.test(href) ? href : new URL(href, apiBase).toString()

/**
 * @param {{gameweek: number, take: (path: string, label: string) => Promise<unknown>,
 *   clubs: Array<{id: string, short: string}>, apiBase: string}} input
 */
export async function fetchOffDayData({ gameweek, take, clubs, apiBase }) {
  const previous = gameweek - 1
  const [market, seasonStats, board, pricesToday, season, prevTop, prevBoard] = await Promise.all([
    take(`/players?per_page=${MARKET_PAGE}`, 'players'),
    take('/players/season-stats', 'seasonStats'),
    take(`/leagues/global?per_page=${BOARD_ROWS}`, 'leaderboard'),
    take('/players/price-changes?window=24h', 'priceChangesToday'),
    take('/fixtures', 'seasonFixtures'),
    previous >= 1 ? take(`/gameweeks/${previous}/top-players?limit=1`, 'previousTopPlayer') : null,
    previous >= 1 ? take(`/gameweeks/${previous}/standings?limit=1`, 'previousBoard') : null,
  ])

  const shortById = new Map((clubs ?? []).map((c) => [c.id, c.short]))
  const clubShort = (code) => shortById.get(code) ?? code

  const players = market
    ? rows(market).map((p) => ({ ...p, clubShort: clubShort(p.club), photoUrl: absolutePhoto(p.photoUrl, apiBase) }))
    : null

  const today = pricesToday ? [...(pricesToday.risers ?? []), ...(pricesToday.fallers ?? [])] : []

  return {
    players,
    seasonStats: seasonStats ? rows(seasonStats).map((s) => ({ ...s, clubShort: clubShort(s.club) })) : null,
    leaderboard: board ? rows(board) : null,
    priceChangesToday: today.length ? today.map((c) => ({ ...c, clubShort: clubShort(c.club) })) : null,
    seasonFixtures: season ? rows(season) : null,
    previousRound: {
      topPlayer: prevTop ? (rows(prevTop)[0] ?? null) : null,
      topManager: prevBoard ? (rows(prevBoard)[0] ?? null) : null,
    },
  }
}
