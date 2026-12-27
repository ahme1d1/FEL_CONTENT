/** Where a player's cut-out lives, by the id in his photo's address. */

import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** The path of his picture in one of the asset folders, or null when he has none. */
export function cutoutPath(photo, folder = 'players') {
  const id = /players\/(\d+)\./.exec(photo ?? '')?.[1]
  if (!id) return null
  const path = fileURLToPath(new URL(`./assets/${folder}/${id}.webp`, import.meta.url))
  return existsSync(path) ? path : null
}

export const hasCutout = (photo) => cutoutPath(photo) !== null

/** Whether the line-up can show him from head to waist. */
export const hasLargePhoto = (photo) => cutoutPath(photo, 'players-side') !== null || cutoutPath(photo, 'players-full') !== null
