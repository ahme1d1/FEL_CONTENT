import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseMatch } from '../live/filgoal.mjs'
import { watchMatches } from '../live/watch-loop.mjs'

/**
 * Six of GW12's matches, 22-23 December 2026, played back minute by minute from the pages FilGoal
 * served. The expected scores are our own API's final data, not anything read from those pages.
 */
const FINAL = {
  'ABQ-WDY': [0, 0], 'ASY-ENP': [1, 2], 'NBE-QAN': [2, 2], 'GHZ-MOK': [1, 1], 'MAS-GON': [5, 2], 'ZAM-TLG': [1, 0],
}
const KICKOFFS = {
  375970: '2026-12-22T15:00:00Z', 375969: '2026-12-22T15:00:00Z', 375972: '2026-12-22T18:00:00Z', 375971: '2026-12-22T18:00:00Z', 375973: '2026-12-23T15:00:00Z', 375975: '2026-12-23T18:00:00Z',
}
const page = (id) => readFileSync(new URL(`./fixtures/filgoal/match-${id}.html`, import.meta.url), 'utf8')
const finals = new Map(Object.keys(KICKOFFS).map((id) => [Number(id), parseMatch(page(id), Number(id))]))

/** The match as its page stood at `t`: goals already scored, and not over until it was. */
function asOf(id, t) {
  const m = finals.get(id)
  const goals = m.goals.filter((g) => Date.parse(g.at) + 30_000 <= t)
  const over = Date.parse(m.endedAt) <= t
  const began = (iso) => iso !== null && Date.parse(iso) <= t
  return {
    ...m, goals, reds: m.reds.filter((r) => Date.parse(r.at) + 30_000 <= t),
    isHalfTime: began(m.halfTimeAt) && !began(m.halves.second),
    halves: { first: began(m.halves.first) ? m.halves.first : null, second: began(m.halves.second) ? m.halves.second : null },
    // When FilGoal shows a line-up is not known yet; an hour before kickoff is the assumption here.
    lineups: t >= Date.parse(KICKOFFS[id]) - 60 * 60_000 ? m.lineups : { home: null, away: null },
    status: over ? 'finished' : 'live', endedAt: over ? m.endedAt : null,
    homeScore: goals.filter((g) => g.side === 'home').length, awayScore: goals.filter((g) => g.side === 'away').length,
  }
}

test('six real matches make every post they should, each once and on time', async () => {
  const fixtures = [...finals].map(([id, m]) => ({ gw: 12, home: m.home, away: m.away, homeClub: { short: m.home, color: '#123456' }, awayClub: { short: m.away, color: '#654321' }, kickoffAt: KICKOFFS[id], status: 'SCHEDULED' }))
  const book = []
  const posts = []
  const alerts = []
  let now = Date.parse('2026-12-22T14:50:00Z')
  const run = () =>
    watchMatches({
      fixtures, players: [],
      ledger: { read: () => book, append: (r) => book.push(r), save: async () => {} },
      reader: { day: async () => [...finals.keys()], match: async (id) => asOf(id, now) },
      render: async (source) => source,
      publish: async ({ id, image }) => { posts.push({ id, at: now, data: image.data, card: image.card }); return { postId: `77_${posts.length}`, remoteId: `${posts.length}` } },
      amend: async () => assert.fail('nothing was cancelled or corrected in these matches'),
      notify: async ({ text }) => { alerts.push(text) },
      clock: { now: () => now, sleep: async (ms) => { now += ms } },
      log: () => {},
    })
  // publish.yml's tick starts a watcher every five minutes; one with nothing to do leaves at once.
  while (now < Date.parse('2026-12-23T21:00:00Z')) {
    await run()
    now += 5 * 60_000
  }

  const goals = posts.filter((p) => p.card === 'V2_GOAL')
  const results = posts.filter((p) => p.card === 'V2_FULL_TIME')
  const count = (card) => posts.filter((p) => p.card === card).length
  assert.equal(goals.length, 17)
  assert.equal(count('V2_HALF_TIME'), 6)
  assert.deepEqual(posts.filter((p) => p.card === 'V2_RED_CARD').map((p) => p.data.player.name), ['أحمد شريف'])
  assert.deepEqual(posts.filter((p) => p.card === 'V2_LINEUP').map((p) => p.data.club), ['ZAM'])
  assert.equal(posts.length, 31)
  assert.equal(new Set(posts.map((p) => p.id)).size, posts.length)
  assert.deepEqual(Object.fromEntries(results.map((p) => [`${p.data.home}-${p.data.away}`, [p.data.homeScore, p.data.awayScore]])), FINAL)
  for (const p of results) {
    const m = [...finals.values()].find((x) => x.home === p.data.home)
    assert.ok(p.at - Date.parse(m.endedAt) < 90_000, `${p.id} was ${(p.at - Date.parse(m.endedAt)) / 1000}s after the whistle`)
    assert.equal(p.data.homeGoals.length + p.data.awayGoals.length, p.data.homeScore + p.data.awayScore)
  }
  assert.deepEqual(alerts, [])
})
