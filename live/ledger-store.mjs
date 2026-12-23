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
 */

import { execFile, execFileSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { appendLedger, readLedger } from '../publish/ledger.mjs'

const BRANCH = 'live-ledger'
const FILE = 'live-ledger.jsonl'
export const MAIN_COPY = 'publish/live-ledger.jsonl'
const PUSH_ATTEMPTS = 4
const RETRY_MS = 2_000
const IDENTITY = ['-c', 'user.name=fel-live', '-c', 'user.email=noreply@fantasyeg.com']

const run = promisify(execFile)
const git = (cwd, ...args) => run('git', [...IDENTITY, ...args], { cwd })

function openBranch(repoDir, stateDir) {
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

async function commitIfChanged(cwd, path, message) {
  await git(cwd, 'add', path)
  const changed = await git(cwd, 'diff', '--cached', '--quiet', '--', path).then(() => false, () => true)
  if (changed) await git(cwd, 'commit', '--quiet', '-m', message)
}

async function withAttempts(what, retryMs, fn) {
  let last
  for (let attempt = 1; attempt <= PUSH_ATTEMPTS; attempt += 1) {
    try {
      return await fn()
    } catch (err) {
      last = err
      if (attempt < PUSH_ATTEMPTS) await new Promise((r) => setTimeout(r, retryMs))
    }
  }
  throw new Error(`could not push ${what}: ${String(last.stderr ?? last.message).trim().split('\n').at(-1)}`, { cause: last })
}

export function openLedgerStore({ repoDir, stateDir, retryMs = RETRY_MS }) {
  openBranch(repoDir, stateDir)
  const path = join(stateDir, FILE)

  const pushBranch = async () => {
    await commitIfChanged(stateDir, FILE, 'chore(live): record a live post')
    await withAttempts(BRANCH, retryMs, () => git(stateDir, 'push', '--quiet', 'origin', `HEAD:refs/heads/${BRANCH}`))
  }
  const copyToMain = async () => {
    copyFileSync(path, join(repoDir, MAIN_COPY))
    await commitIfChanged(repoDir, MAIN_COPY, 'chore(live): record the live posts of a finished match')
    await withAttempts('main', retryMs, async () => {
      await git(repoDir, 'pull', '--quiet', '--rebase', '--autostash', 'origin', 'main')
      await git(repoDir, 'push', '--quiet', 'origin', 'HEAD:refs/heads/main')
    })
  }

  return {
    read: () => readLedger(path),
    append: (entry) => appendLedger(path, entry),
    save: async ({ matchOver = false } = {}) => {
      await pushBranch()
      if (matchOver) await copyToMain()
    },
  }
}
