import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openLedgerStore } from '../live/ledger-store.mjs'

const git = (dir, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim()

/** A bare origin and a runner's checkout of main, like actions/checkout leaves it. */
function world(t) {
  const root = mkdtempSync(join(tmpdir(), 'fel-live-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const origin = join(root, 'origin.git')
  const seed = join(root, 'seed')
  mkdirSync(seed)
  git(root, 'init', '-q', '--bare', '-b', 'main', origin)
  git(seed, 'init', '-q', '-b', 'main')
  mkdirSync(join(seed, 'publish'))
  writeFileSync(join(seed, 'publish/ledger.jsonl'), '{}\n')
  git(seed, 'add', '.')
  git(seed, 'commit', '-qm', 'seed')
  git(seed, 'push', '-q', origin, 'main')
  const checkout = (name) => { git(root, 'clone', '-q', origin, name); return join(root, name) }
  const open = (name) => openLedgerStore({ repoDir: checkout(name), stateDir: join(root, `${name}-state`), retryMs: 1 })
  const show = (ref, path) => { try { return git(origin, 'show', `${ref}:${path}`) } catch { return null } }
  return { root, origin, seed, checkout, open, show }
}

test('a claim reaches the live-ledger branch and leaves main alone', async (t) => {
  const w = world(t)
  const before = git(w.origin, 'rev-parse', 'main')
  const store = w.open('a')
  assert.deepEqual(store.read(), [])
  store.append({ id: 'x', state: 'claimed' })
  await store.save()
  assert.match(w.show('live-ledger', 'live-ledger.jsonl'), /"claimed"/)
  // Every push to main rebuilds Pages, and an evening of goals would exhaust its hourly allowance.
  assert.equal(git(w.origin, 'rev-parse', 'main'), before)
})

test('a new watcher starts from what the last one saved', async (t) => {
  const w = world(t)
  const first = w.open('a')
  first.append({ id: 'x', state: 'claimed' })
  await first.save()
  const second = w.open('b')
  assert.deepEqual(second.read(), [{ id: 'x', state: 'claimed' }])
  second.append({ id: 'x', state: 'published' })
  await second.save()
  assert.equal(w.show('live-ledger', 'live-ledger.jsonl').split('\n').length, 2)
})

test('when a match is over the record is copied to main, even if main has moved', async (t) => {
  const w = world(t)
  const store = w.open('a')
  writeFileSync(join(w.seed, 'other.txt'), 'someone else pushed')
  git(w.seed, 'add', '.')
  git(w.seed, 'commit', '-qm', 'other')
  git(w.seed, 'push', '-q', w.origin, 'main')
  store.append({ id: 'ft', state: 'published' })
  await store.save({ matchOver: true })
  assert.match(w.show('main', 'publish/live-ledger.jsonl'), /"ft"/)
  assert.equal(w.show('main', 'other.txt'), 'someone else pushed')
})

test('a push that cannot succeed is an error, so nothing is posted on an unsaved claim', async (t) => {
  const w = world(t)
  const store = w.open('a')
  rmSync(w.origin, { recursive: true, force: true })
  store.append({ id: 'x', state: 'claimed' })
  await assert.rejects(() => store.save(), /live-ledger/)
})

test('a copy to main that never happened is made by the next watcher', async (t) => {
  const w = world(t)
  const first = w.open('a')
  first.append({ id: 'ft', state: 'published' })
  await first.save()
  assert.equal(w.show('main', 'publish/live-ledger.jsonl'), null)
  await w.open('b').syncMain()
  assert.match(w.show('main', 'publish/live-ledger.jsonl'), /"ft"/)
})

test('main’s copy edited by someone else does not block the next one', async (t) => {
  const w = world(t)
  const store = w.open('a')
  writeFileSync(join(w.seed, 'publish/live-ledger.jsonl'), '{"id":"by-hand"}\n')
  git(w.seed, 'add', '.')
  git(w.seed, 'commit', '-qm', 'edited by hand')
  git(w.seed, 'push', '-q', w.origin, 'main')
  store.append({ id: 'ft', state: 'published' })
  await store.save({ matchOver: true })
  assert.match(w.show('main', 'publish/live-ledger.jsonl'), /"ft"/)
})

test('a record someone added to the branch by hand is kept, and ours still gets through', async (t) => {
  const w = world(t)
  const store = w.open('a')
  store.append({ id: 'x', state: 'claimed' })
  await store.save()
  const other = w.open('b')
  other.append({ id: 'by-hand', state: 'skipped' })
  await other.save()
  store.append({ id: 'x', state: 'published' })
  await store.save()
  const saved = w.show('live-ledger', 'live-ledger.jsonl')
  assert.match(saved, /by-hand/)
  assert.match(saved, /"x","state":"published"/)
  assert.equal(store.read().length, 3)
})
