/**
 * Which of a round's matches «predict the score» has already asked about, read back from the round's
 * own posts, so the match-day preview, which asks the same question, never asks it of the same match
 * (owner, 2026-12-16: no repeats).
 *
 * @param {Array<{gameweek: number, posts: object[]}>} manifests every manifest on disk
 * @param {number} gameweek the round being authored
 * @returns {string[]} «HOME-AWAY» club codes
 */
export const predictedFixtures = (manifests, gameweek) =>
  manifests
    .filter((m) => m?.gameweek === gameweek)
    .flatMap((m) => m.posts ?? [])
    .filter((p) => p.kind === 'predict' && p.source?.data?.home?.club && p.source.data.away?.club)
    .map((p) => `${p.source.data.home.club}-${p.source.data.away.club}`)
