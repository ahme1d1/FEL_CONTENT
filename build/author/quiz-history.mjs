/**
 * Which players the quiz has already asked about this season, read from earlier rounds' manifests.
 *
 * Owner call, 2026-12-16: the quiz never reuses a player, across the whole season and not only
 * within one break. Within a break the day-by-day stride already guarantees that; across rounds
 * the only memory is what was published, so it is read back from the manifests themselves rather
 * than kept in a side file that could drift from them.
 */

const QUIZ_KINDS = new Set(['quiz', 'quizAnswer'])

/**
 * @param {Array<{gameweek: number, posts: object[]}>} manifests every manifest on disk
 * @param {number} gameweek the round being authored; its own manifest is not counted
 * @returns {number[]} player ids, ascending
 */
export function usedQuizPlayers(manifests, gameweek) {
  const used = new Set()
  for (const m of manifests) {
    if (!(m?.gameweek < gameweek)) continue
    for (const post of m.posts ?? []) {
      const id = post?.source?.data?.playerId
      if (QUIZ_KINDS.has(post.kind) && Number.isInteger(id)) used.add(id)
    }
  }
  return [...used].sort((a, b) => a - b)
}
