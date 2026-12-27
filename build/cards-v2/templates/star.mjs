/**
 * Who stands large on the line-up. A different man every match: the starters with a large photo take turns first, the
 * best-known first, and nobody comes back until the others have had theirs. A man alone with a large photo stands
 * every other match. With no large photo among the starters, everyone with a small one takes his turn.
 */
export const REST = 10

/** Whoever has not had his turn since the others did. Only this pool's own turns count. */
function whoseTurn(pool, recent, rest) {
  const names = pool.map((p) => p.name)
  const resting = recent.filter((name) => names.includes(name)).slice(-rest)
  return pool.filter((p) => !(rest > 0 && resting.includes(p.name)))
}

export function pickStar(men, { turn = 0, recent = [], hasPhoto, hasLarge = () => false }) {
  const known = men.filter((p) => p.photo && hasPhoto(p.photo)).sort((a, b) => (b.sel ?? 0) - (a.sel ?? 0) || a.name.localeCompare(b.name))
  const large = known.filter((p) => hasLarge(p.photo))
  const isAloneAndJustStood = large.length === 1 && recent.at(-1) === large[0].name
  const pool = large.length && !isAloneAndJustStood ? large : known.filter((p) => !isAloneAndJustStood || p !== large[0])
  const ready = whoseTurn(pool, recent, Math.min(REST, Math.max(0, pool.length - 1)))
  return ready.length ? ready[turn % ready.length] : (known[0] ?? null)
}
