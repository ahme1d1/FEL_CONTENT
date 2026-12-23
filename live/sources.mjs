/** What the watcher needs from our own API: the season's fixtures, and the players' names, positions and photos. */

import { absolutePhoto } from '../build/author/sources-offday.mjs'
import { DEFAULT_API_BASE } from '../build/author/sources.mjs'

/** The API caps a page at 1000 and the whole market is about 700. */
const ALL_PLAYERS = '/players?per_page=1000'

const rows = (data) => (Array.isArray(data) ? data : (data?.data ?? []))

export const fetchFixtures = async (read) => rows(await read('/fixtures'))

export const fetchPlayers = async (read, apiBase = DEFAULT_API_BASE) =>
  rows(await read(ALL_PLAYERS)).map((p) => ({ ...p, photoUrl: absolutePhoto(p.photoUrl, apiBase) }))
