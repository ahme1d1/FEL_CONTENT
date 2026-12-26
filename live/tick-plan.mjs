/**
 * What the five-minute tick should do about the watcher. Pure, so the switch can be tested.
 *
 * live.yml names each run «Live on» or «Live dry», which is how a run in the wrong mode is told apart.
 * Off means off: a watcher lives for hours, so it is stopped rather than left to finish.
 */

const MODES = new Set(['on', 'dry'])

/**
 * @param {{job?: string}} input `job` is the first word of the workflow's run name: «Live» or «Bonus»
 * @returns {{cancel: number[], start: 'on'|'dry'|null}}
 */
export function planTick({ mode, matches, runs, job = 'Live' }) {
  const active = runs.filter((r) => r.status !== 'completed')
  const wanted = MODES.has(mode) ? mode : null
  const isRight = (run) => wanted !== null && run.displayTitle === `${job} ${wanted}`
  const cancel = active.filter((r) => !isRight(r)).map((r) => r.databaseId)
  const start = wanted && matches.length > 0 && !active.some(isRight) ? wanted : null
  return { cancel, start }
}
