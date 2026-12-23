/**
 * Matching a FilGoal scorer to our own player, for his photo and his position.
 *
 * Our squads were first imported from FilGoal, so most names are identical. The rest differ by a
 * hamza, or by one name more or less. A wrong match puts a stranger's face on a goal, so anything
 * that could be two men is no match at all, and the card falls back to FilGoal's spelling.
 */

const MIN_SHARED_WORDS = 2

const words = (name) =>
  String(name ?? '')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // «ثيام» and «تيام»: a foreign th is typed either way.
    .replace(/ث/g, 'ت')
    .trim()
    // «عبد الله» and «عبدالله» are one name, and «زياني» and «الزياني» one family.
    .replace(/(^|\s)(عبد|ابو)\s+/g, '$1$2')
    .split(/\s+/)
    .map((w) => w.replace(/^ال(?=.{3})/, ''))
    .filter(Boolean)

const isSubset = (small, big) => small.every((w) => big.includes(w))

/** @returns {object|null} the one player of `club` this name can only be */
export function findPlayer(players, { club, name }) {
  const wanted = words(name)
  const squad = players.filter((p) => p.club === club).map((player) => ({ player, words: words(player.name) }))

  const exact = squad.filter((p) => p.words.join(' ') === wanted.join(' '))
  if (exact.length === 1) return exact[0].player
  if (exact.length > 1) return null

  const close = squad.filter(
    (p) =>
      Math.min(p.words.length, wanted.length) >= MIN_SHARED_WORDS &&
      (isSubset(p.words, wanted) || isSubset(wanted, p.words)),
  )
  return close.length === 1 ? close[0].player : null
}
