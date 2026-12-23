import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { filgoalReader, leagueMatchIds, parseMatch } from '../live/filgoal.mjs'

const page = (name) => readFileSync(new URL(`./fixtures/filgoal/${name}.html`, import.meta.url), 'utf8')
const match = (id) => parseMatch(page(`match-${id}`), id)
const brief = (g) => [g.minute, g.name, g.kind, g.side]

/* The real GW12 pages, checked by hand against our own API's final data. */

test('a finished match reads as finished, with the instant it ended', () => {
  const m = match(375973)
  assert.equal(m.home, 'MAS')
  assert.equal(m.away, 'GON')
  assert.equal(m.status, 'finished')
  assert.equal(m.endedAt, '2026-12-23T17:02:13.767Z')
  assert.deepEqual([m.homeScore, m.awayScore], [5, 2])
})

test('goals come out in the order they were scored, penalties marked', () => {
  assert.deepEqual(match(375973).goals.map(brief), [
    ["26'", 'عمرو السعداوي', 'goal', 'home'],
    ["34'", 'علي سليمان', 'goal', 'home'],
    ["51'", 'علي سليمان', 'goal', 'home'],
    ["58'", 'محمد رضا', 'goal', 'away'],
    ["64'", 'رضا صلاح', 'goal', 'away'],
    ["69'", 'صلاح محسن', 'penalty', 'home'],
    ["82'", 'حسن علي', 'goal', 'home'],
  ])
})

// FilGoal files an own goal under the scorer's own team. Counted there, Asyut 1-2 Enppi would read 0-3.
test('an own goal counts for the other side', () => {
  const m = match(375969)
  assert.deepEqual([m.homeScore, m.awayScore], [1, 2])
  assert.deepEqual(m.goals.map(brief), [
    ["57'", 'حسام غانم', 'goal', 'away'],
    ["78'", 'أحمد خليل كالوشا', 'own', 'home'],
    ["87'", 'محمد حمدي إبراهيم', 'goal', 'away'],
  ])
  assert.equal(m.goals[1].club, 'ENP')
})

test('a goal in added time shows the added minute', () => {
  assert.equal(match(375972).goals.at(-1).minute, "90+1'")
})

test('a match with no goals has an empty list, not a missing one', () => {
  assert.deepEqual(match(375970).goals, [])
})

test('half time is live, not finished, and carries the goal so far', () => {
  const m = parseMatch(page('match-375975-halftime'), 375975)
  assert.equal(m.status, 'live')
  assert.equal(m.endedAt, null)
  assert.deepEqual(m.goals.map(brief), [["37'", 'عدي الدباغ', 'penalty', 'home']])
  // First half started 18:00-ish UTC; 37 minutes in is the wall-clock instant staleness is judged on.
  assert.ok(Math.abs(Date.parse(m.goals[0].at) - Date.parse('2026-12-23T18:38:00Z')) < 3 * 60_000, m.goals[0].at)
})

test('a changed page layout is an error, never an empty match', () => {
  assert.throws(() => parseMatch('<html><body>redesigned</body></html>', 375973), /layout/)
  assert.throws(() => parseMatch(page('match-375973'), 999), /layout/)
})

test('a club we do not know is an error that names it', () => {
  const html = page('match-375973').replace('"HomeTeamId":8', '"HomeTeamId":4242')
  assert.throws(() => parseMatch(html, 375973), /4242/)
})

test('the day page gives the Egyptian league matches and nothing else', () => {
  assert.deepEqual(
    leagueMatchIds(page('day-2026-12-23')).sort(),
    [375969, 375970, 375971, 375972, 375973, 375974, 375975, 375976, 375977, 375978],
  )
})

test('the reader asks FilGoal for a day and a match by number', async () => {
  const asked = []
  const fetchFn = async (url) => {
    asked.push(url)
    return { ok: true, status: 200, text: async () => page(url.includes('date=') ? 'day-2026-12-23' : 'match-375973') }
  }
  const read = filgoalReader({ fetchFn })
  assert.equal((await read.day('2026-12-23')).length, 10)
  assert.equal((await read.match(375973)).homeScore, 5)
  assert.deepEqual(asked, ['https://www.filgoal.com/matches/?date=2026-12-23', 'https://www.filgoal.com/matches/375973'])
})

test('a refused page is an error carrying the status', async () => {
  const read = filgoalReader({ fetchFn: async () => ({ ok: false, status: 503, text: async () => '' }) })
  await assert.rejects(() => read.match(375973), /503/)
})
