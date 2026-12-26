import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseMatch } from '../live/filgoal.mjs'

const page = (name) => readFileSync(new URL(`./fixtures/filgoal/${name}.html`, import.meta.url), 'utf8')
const zamalek = () => parseMatch(page('match-375975'), 375975)

/* Real pages from GW11 and GW12: Zamalek - Talaea El Gaish and El Mokawloon - Modern Sport. */

test('a second yellow is a red card, and says which kind it was', () => {
  assert.deepEqual(zamalek().reds.map((r) => [r.kind, r.side, r.club, r.name, r.minute]), [['secondYellow', 'home', 'ZAM', 'أحمد شريف', "39'"]])
})

test('a straight red card is read with its player and minute', () => {
  const m = parseMatch(page('match-375966'), 375966)
  assert.deepEqual(m.reds.map((r) => [r.kind, r.club, r.name, r.minute]), [['red', 'MOK', 'إدريسا تيام', "80'"]])
  assert.ok(Number.isInteger(m.reds[0].playerId))
})

test('a red card carries the instant it happened, from the start of its half', () => {
  assert.equal(zamalek().reds[0].at, '2026-12-23T18:40:00.433Z')
})

test('a match without red cards has an empty list', () => {
  assert.deepEqual(parseMatch(page('match-375973'), 375973).reds, [])
})

test('half time is known while it is on, with the instant it began', () => {
  const m = parseMatch(page('match-375975-halftime'), 375975)
  assert.equal(m.isHalfTime, true)
  assert.equal(m.halfTimeAt, '2026-12-23T18:50:07.327Z')
})

test('a finished match is not at half time but remembers when it was', () => {
  assert.equal(zamalek().isHalfTime, false)
  assert.equal(zamalek().halfTimeAt, '2026-12-23T18:50:07.327Z')
})

test('the start of each half is known, and null before it is played', () => {
  assert.deepEqual(zamalek().halves, { first: '2026-12-23T18:01:00.433Z', second: '2026-12-23T19:07:51.093Z' })
  assert.deepEqual(parseMatch(page('match-375976-before'), 375976).halves, { first: null, second: null })
})

test('a line-up is eleven men in the lines of their formation, keeper first', () => {
  const { home, away } = zamalek().lineups
  assert.equal(home.formation, '4-2-3-1')
  assert.deepEqual(home.lines.map((line) => line.map((p) => p.name)), [
    ['مهدي سليمان'],
    ['محمد فرج', 'محمد إسماعيل', 'محمود حمدي الونش', 'محمود بنتايك'],
    ['محمد شحاتة', 'أحمد ربيع'],
    ['عدي الدباغ', 'عبد الله السعيد', 'شيكو بانزا'],
    ['أحمد شريف'],
  ])
  assert.deepEqual(away.lines.map((line) => line.length), [1, 4, 4, 2])
})

test('a line-up carries the shirt numbers, the captain and the bench', () => {
  const { home } = zamalek().lineups
  const eleven = home.lines.flat()
  assert.equal(eleven.filter((p) => p.captain).length, 1)
  assert.equal(eleven.find((p) => p.captain).name, 'محمود حمدي الونش')
  assert.equal(eleven.find((p) => p.name === 'عدي الدباغ').number, 98)
  assert.equal(home.subs.length, 9)
  assert.ok(home.subs.every((p) => p.name && !eleven.some((e) => e.playerId === p.playerId)))
})

test('before the line-ups are out there are none, which is not an error', () => {
  assert.deepEqual(parseMatch(page('match-375976-before'), 375976).lineups, { home: null, away: null })
})

/* FilGoal's editors type a line-up in over a few minutes; half of one must never reach a card. */
const edited = (change) => {
  const html = page('match-375975')
  const start = html.indexOf('{', html.indexOf('viewModelData'))
  const model = JSON.parse(html.slice(start, html.lastIndexOf('};') + 1))
  change(model)
  return parseMatch(`<script>var viewModelData = ${JSON.stringify(model)};</script>`, 375975).lineups.home
}
const starters = (m) => m.MatchTeamsSquads.filter((p) => p.TeamId === m.HomeTeamId && !p.IsSpare)

test('an unfinished line-up is no line-up', () => {
  assert.equal(edited((m) => { starters(m)[5].IsSpare = true }), null)
  assert.equal(edited((m) => { m.HomeTeamFormationName = null }), null)
  assert.equal(edited((m) => { m.HomeTeamFormationName = '4-4-1' }), null)
  assert.equal(edited((m) => { starters(m)[0].PlayerPositionId = 2 }), null)
  assert.equal(edited((m) => { starters(m)[3].PersonName = '' }), null)
})
