/**
 * Where the watcher remembers what it posted.
 *
 * On its own branch, `live-ledger`, because every push to main rebuilds GitHub Pages and a night of
 * goals is dozens of pushes: enough to use up the hourly build allowance the other posts' images
 * depend on. main gets a copy once per finished match, which is all that author-cli (is the result
 * already posted?) and insights need.
 *
 * `save` throws when the branch cannot be pushed. The watcher relies on that: a claim that is not
 * saved is not posted.
 *
 * Nothing is ever rebased. Each attempt starts from what origin has now and lays our records on top,
 * so a push by someone else, or a record added by hand, costs a retry and never a stuck checkout.
 */

import { execFile, execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { appendLedger, readLedger } from '../publish/ledger.mjs'

const LIVE = { branch: 'live-ledger', file: 'live-ledger.jsonl' }
export const MAIN_COPY = 'publish/live-ledger.jsonl'
/** Seconds between attempts, in units of `retryMs`: long enough to outlast a GitHub hiccup, short for a goal. */
const BACKOFF = [1, 3, 8, 15]
const RETRY_MS = 1_000
const IDENTITY = ['-c', 'user.name=fel-live', '-c', 'user.email=noreply@fantasyeg.com']

const run = promisify(execFile)
const git = (cwd, ...args) => run('git', [...IDENTITY, ...args], { cwd })

function openBranch(repoDir, stateDir, BRANCH) {
  if (existsSync(stateDir)) return
  const now = (...args) => execFileSync('git', args, { cwd: repoDir, stdio: 'pipe' })
  const exists = now('ls-remote', '--heads', 'origin', BRANCH).toString().trim() !== ''
  if (exists) {
    now('fetch', '--quiet', 'origin', BRANCH)
    now('worktree', 'add', '--quiet', '--detach', stateDir, 'FETCH_HEAD')
  } else {
    now('worktree', 'add', '--quiet', '--orphan', '-b', BRANCH, stateDir)
  }
}

const lines = (text) => text.split('\n').filter(Boolean)
const readLines = (path) => (existsSync(path) ? lines(readFileSync(path, 'utf8')) : [])

async function commitIfChanged(cwd, path, message) {
  await git(cwd, 'add', path)
  const changed = await git(cwd, 'diff', '--cached', '--quiet', '--', path).then(() => false, () => true)
  if (changed) await git(cwd, 'commit', '--quiet', '-m', message)
}

async function withAttempts(what, retryMs, fn) {
  for (const [attempt, wait] of [...BACKOFF, null].entries()) {
    try {
      return await fn(attempt)
    } catch (err) {
      if (wait === null) throw new Error(`could not push ${what}: ${String(err.stderr ?? err.message).trim().split('\n').at(-1)}`, { cause: err })
      await new Promise((r) => setTimeout(r, wait * retryMs))
    }
  }
}

/** The file's own lines, then the given ones it does not have. */
function writeUnion(path, lines) {
  const there = existsSync(path) ? readLines(path) : []
  const known = new Set(there)
  writeFileSync(path, [...there, ...lines.filter((l) => !known.has(l))].map((l) => `${l}\n`).join(''))
}

/** `branch` and `file` are for a job that keeps a book of its own; `syncMain` is only for the live posts' one. */
export function openLedgerStore({ repoDir, stateDir, retryMs = RETRY_MS, branch: BRANCH = LIVE.branch, file: FILE = LIVE.file }) {
  openBranch(repoDir, stateDir, BRANCH)
  const path = join(stateDir, FILE)
  const mainDir = `${stateDir}-main`

  const pushBranch = () =>
    withAttempts(BRANCH, retryMs, async (attempt) => {
      if (attempt > 0) await takeInOthers()
      await commitIfChanged(stateDir, FILE, 'chore(live): record a live post')
      await git(stateDir, 'push', '--quiet', 'origin', `HEAD:refs/heads/${BRANCH}`)
    })

  /** Somebody else wrote to the branch: keep their records, then ours that they do not have. */
  const takeInOthers = async () => {
    const ours = readLines(path)
    await git(stateDir, 'fetch', '--quiet', 'origin', BRANCH)
    await git(stateDir, 'reset', '--quiet', '--hard', 'FETCH_HEAD')
    writeUnion(path, ours)
  }

  /** In a worktree of its own, always reset to origin's main, whatever ref this job checked out. */
  const syncMain = async () => {
    if (!existsSync(path)) return
    await withAttempts('main', retryMs, async () => {
      await git(repoDir, 'fetch', '--quiet', 'origin', 'main')
      const { stdout } = await git(repoDir, 'rev-parse', 'FETCH_HEAD')
      const tip = stdout.trim()
      if (!existsSync(mainDir)) await git(repoDir, 'worktree', 'add', '--quiet', '--detach', mainDir, tip)
      await git(mainDir, 'reset', '--quiet', '--hard', tip)
      // The bonus job and the watcher both write here, so what main has and this job does not is kept.
      writeUnion(join(mainDir, MAIN_COPY), readLines(path))
      await commitIfChanged(mainDir, MAIN_COPY, 'chore(live): record the live posts of a finished match')
      await git(mainDir, 'push', '--quiet', 'origin', 'HEAD:refs/heads/main')
    })
  }

  return {
    read: () => readLedger(path),
    append: (entry) => appendLedger(path, entry),
    save: async ({ matchOver = false } = {}) => {
      await pushBranch()
      if (matchOver) await syncMain()
    },
    syncMain,
  }
}
