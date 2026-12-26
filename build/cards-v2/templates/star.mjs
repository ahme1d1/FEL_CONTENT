/**
 * Who stands large on the line-up. A different man every match: everyone who starts and has a photo takes his turn,
 * the best-known first, and nobody comes back until the others have had theirs.
 */
export const REST = 10

export function pickStar(men, { turn = 0, recent = [], hasPhoto }) {
  const known = men.filter((p) => p.photo && hasPhoto(p.photo)).sort((a, b) => (b.sel ?? 0) - (a.sel ?? 0) || a.name.localeCompare(b.name))
  const resting = recent.slice(-Math.min(REST, Math.max(0, known.length - 1)))
  const ready = known.filter((p) => !resting.includes(p.name))
  return ready.length ? ready[turn % ready.length] : (known[0] ?? null)
}
