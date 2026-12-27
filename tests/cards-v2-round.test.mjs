import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildUpV2Card,
  deadlineV2Card,
  formationOfXi,
  leagueTableV2Card,
  pitchLines,
  playerOfRoundV2Card,
  podiumV2Card,
  questionV2Card,
  teamOfWeekV2Card,
  topPlayersV2Card,
  winnerV2Card,
} from '../build/author/cards-v2-round.mjs'
import { ROUND_V2_BUILDERS } from '../build/author/round-builders.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'

const ctx = { crest: (code) => `crest:${code}`, shirt: (code) => `shirt:${code}`, photo: (url) => `photo:${url}`, cutout: () => null, full: () => null }
const render = (src) => renderCardHtml(src.card, src.data, ctx)
const clean = (html) => assert.doesNotMatch(html, /undefined|NaN|\[object/)

const fixture = (home, away, kickoffAt) => ({ home, away, homeClub: { short: home }, awayClub: { short: away }, kickoffAt, status: 'SCHEDULED' })
const ROUND = [fixture('MOD', 'PTJ', '2026-12-24T18:00:00Z'), fixture('ABQ', 'WDY', '2026-12-22T15:00:00Z')]

// An eleven in a 3-5-2, the shape v1 had a card for, and one in a 4-5-1 it did too; v2 needs neither list.
const xi = (shape) => {
  const [d, m, f] = shape.split('-').map(Number)
  const make = (pos, n, from) => Array.from({ length: n }, (_, i) => ({ playerId: from + i, name: `لاعب رقم ${from + i}`, club: 'AHL', pos, points: from + i }))
  return [...make('GK', 1, 1), ...make('DEF', d, 10), ...make('MID', m, 20), ...make('FWD', f, 30)]
}

test('the captain card takes three candidates, armband on the first, each against its opponent', () => {
  const players = [1, 2, 3].map((id) => ({ id, name: `لاعب ${id}`, club: id === 1 ? 'MOD' : 'ABQ', clubShort: 'x', pos: 'FWD', price: 6.5, form: 8 - id, photoUrl: null }))
  const src = questionV2Card({ gameweek: 12, players, fixtures: ROUND })
  assert.equal(src.data.rows[0].against, 'ضد PTJ')
  assert.equal(src.data.rows.length, 3)
  const html = render(src)
  assert.match(html, />C</)
  clean(html)
  assert.throws(() => questionV2Card({ gameweek: 12, players: players.slice(0, 2), fixtures: ROUND }), /takes 3/)
})

test('the build-up card carries the deadline and the round’s fixtures in kickoff order', () => {
  const src = buildUpV2Card({ gameweek: 12, deadline: '2026-12-22T14:00:00Z', fixtures: ROUND })
  assert.equal(src.data.deadlineDay, 'التلات 22 ديسمبر')
  assert.equal(src.data.deadlineTime, '4:00 PM')
  assert.equal(src.data.fixtures[0].home, 'ABQ')
  clean(render(src))
})

test('the deadline ring fills by the share of a day left', () => {
  const src = deadlineV2Card({ gameweek: 12, deadline: '2026-12-22T14:00:00Z', publishAt: '2026-12-22T12:00:00Z', untilDeadline: 'ساعتين' })
  assert.equal(src.data.title, 'فاضل ساعتين')
  assert.equal(src.data.share, 2 / 24)
  clean(render(src))
  assert.throws(() => deadlineV2Card({ gameweek: 12, deadline: '2026-12-22T14:00:00Z', publishAt: '2026-12-22T15:00:00Z', untilDeadline: 'ساعة' }), /passed/)
})

test('the table shows the top eight with signed goal difference and names the leader', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ club: `C${i}`, clubShort: `نادي ${i}`, p: 11, gf: 20 - i, ga: 10, pts: 30 - i }))
  const src = leagueTableV2Card({ rows, roundsDone: 11 })
  assert.equal(src.data.rows.length, 8)
  assert.equal(src.data.rows[0].gd, '+10')
  assert.equal(src.data.rows[7].gd, '+3')
  assert.equal(src.data.title, 'نادي 0 على القمة')
  assert.equal(src.data.sub, '30 نقطة بعد 11 ماتش')
  assert.equal(src.data.label, 'بعد الجولة 11')
  clean(render(src))
})

test('a pitch lays out any shape, forwards first and the keeper last', () => {
  for (const shape of ['3-5-2', '4-5-1', '5-4-1', '3-4-3']) {
    const lines = pitchLines(xi(shape))
    assert.deepEqual(lines.map((l) => l.length).reverse().join('-'), `1-${shape}`)
    assert.equal(formationOfXi(xi(shape)), shape)
  }
  assert.throws(() => pitchLines(xi('3-5-2').slice(0, 10)), /eleven/)
})

// Owner, 2026-12-23: a pitch shows the club's shirt, not its badge.
test('every card with a pitch dresses its players in the club shirt', () => {
  const winner = winnerV2Card({ gameweek: 9, winner: { name: 'مدير', teamName: 'فريق', gwPts: 69, xi: xi('4-4-2') } })
  const team = teamOfWeekV2Card({ gameweek: 10, team: { formation: '3-5-2', totalPoints: 114, players: xi('3-5-2') } })
  for (const src of [winner, team]) {
    assert.equal(render(src).match(/src="shirt:/g)?.length, 11)
    assert.ok((render(src).match(/src="crest:/g)?.length ?? 0) <= 1, 'only the prize shirt may carry a badge')
  }
})

test('a club with no shirt picture shows its badge instead of a hole', () => {
  const team = teamOfWeekV2Card({ gameweek: 10, team: { formation: '3-5-2', totalPoints: 114, players: xi('3-5-2') } })
  const html = renderCardHtml(team.card, team.data, { ...ctx, shirt: () => null })
  assert.equal(html.match(/src="crest:/g)?.length, 11)
})

test('the winner card names the chip-free winner, his team and the captain on the pitch', () => {
  const eleven = xi('4-4-2').map((p) => (p.playerId === 30 ? { ...p, isCaptain: true } : p))
  const src = winnerV2Card({ gameweek: 9, winner: { name: 'Mohammed Mahmoud', teamName: 'My FEL Team', gwPts: 69, xi: eleven } })
  assert.equal(src.data.points, 69)
  assert.equal(src.data.lines[0].find((p) => p.captain).points, 30)
  const html = render(src)
  assert.match(html, /الجايزة/)
  assert.match(html, /تيشيرت ناديه/, 'no club known: the prize is still named')
  clean(html)
})

test('the winner’s card promises the shirt of the club on the board, and only when the board is sure', () => {
  const winner = { name: 'Mariam', teamName: 'فريقي', gwPts: 92, xi: xi('4-4-2') }
  const clubs = [{ id: 'ZAM', short: 'الزمالك' }]
  const row = { rank: 1, name: 'Mariam', teamName: 'فريقي', gwPts: 92, favoriteClubId: 'ZAM' }
  const build = (gwStandings) => ROUND_V2_BUILDERS.winnerV2({ window: { gameweek: 12 }, data: { topPlayers: [{}], shirtWinner: winner, gwStandings, clubs } })
  const sure = build([row])
  assert.deepEqual([sure.data.club, sure.data.clubName], ['ZAM', 'الزمالك'])
  assert.match(render(sure), /تيشيرت الزمالك/)
  assert.equal(build([{ ...row, teamName: 'فريق تاني' }]).data.club, null, 'the same name with another team is another manager')
  assert.equal(build(null).data.club, null)
})

test('a winner with no eleven still gets the v1 stat card, never no prize post', () => {
  const data = { topPlayers: [{}], shirtWinner: { name: 'مدير', teamName: 'فريق', gwPts: 80, xi: [] } }
  const src = ROUND_V2_BUILDERS.winnerV2({ window: { gameweek: 9 }, data })
  assert.equal(src.engine, undefined)
  assert.equal(src.slug, 'winner')
})

test('the winner waits for settlement like the v1 card did', () => {
  assert.throws(() => ROUND_V2_BUILDERS.winnerV2({ window: { gameweek: 9 }, data: { shirtWinner: { name: 'x' } } }), /settled/)
})

test('the podium draws second, first, third and shows each favourite club', () => {
  const rows = [1, 2, 3].map((rank) => ({ rank, name: `مدير ${rank}`, teamName: `فريق ${rank}`, gwPts: 70 - rank, favoriteClubId: rank === 3 ? null : 'ZAM' }))
  const src = podiumV2Card({ gameweek: 9, rows })
  assert.deepEqual(src.data.spots.map((s) => s.place), [2, 1, 3])
  const html = render(src)
  assert.match(html, /crest:ZAM/)
  clean(html)
})

test('player of the round, top players and team of the week render from settled data', () => {
  const top = [1, 2, 3, 4, 5, 6].map((i) => ({ playerId: i, name: `لاعب ${i}`, club: 'NBE', clubShort: 'البنك', pos: 'FWD', points: 20 - i, photoUrl: i === 1 ? 'https://x/1.jpg' : undefined }))
  const hero = playerOfRoundV2Card({ gameweek: 10, player: top[0] })
  assert.equal(hero.data.pos, 'مهاجم')
  assert.match(render(hero), /photo:https:\/\/x\/1.jpg/)
  const list = topPlayersV2Card({ gameweek: 10, players: top })
  assert.equal(list.data.rows.length, 5)
  assert.match(render(list), /أكتر 5 جابوا نقط/)
  const team = teamOfWeekV2Card({ gameweek: 10, team: { formation: '3-5-2', totalPoints: 114, players: xi('3-5-2') } })
  assert.equal(team.data.label, 'الجولة العاشرة · \u20663-5-2\u2069')
  assert.equal(team.data.lines[0].filter((p) => p.top).length, 1, 'the top scorer is a forward here')
  for (const src of [hero, list, team]) clean(render(src))
})

test('the table waits for the previous round to finish, like the v1 card', () => {
  const data = { previousFixtures: [{ status: 'LIVE' }], standings: [{ club: 'AHL', pts: 1 }] }
  assert.throws(() => ROUND_V2_BUILDERS.leagueTableV2({ window: { gameweek: 12 }, data }), /still has 1/)
})

test('the captain card prints the Arabic club name, not the code the price read carries', () => {
  const candidates = [1, 2, 3].map((id) => ({ id, name: `لاعب ${id}`, club: 'PYR', pos: 'MID', price: 9, form: 7 - id, photoUrl: '/api/v1/assets/players/1.jpg' }))
  const market = candidates.map((p) => ({ ...p, clubShort: 'بيراميدز', photoUrl: `https://api.fantasyeg.com/api/v1/assets/players/${p.id}.jpg` }))
  const src = ROUND_V2_BUILDERS.questionV2({ window: { gameweek: 12 }, data: { captainCandidates: candidates, players: market, fixtures: [] } })
  assert.equal(src.data.rows[0].clubName, 'بيراميدز')
  assert.match(src.data.rows[0].photo, /^https:/)
})

test('the league leader is a row of the table like every other club', () => {
  const clubs = ['PYR', 'AHL', 'ZAM', 'ITT', 'CRA', 'MOD', 'ZED', 'MAS']
  const src = leagueTableV2Card({ rows: clubs.map((club, i) => ({ club, clubShort: club, p: 12, gf: 20, ga: 9, pts: 34 - i })), roundsDone: 12 })
  const html = renderCardHtml(src.card, src.data, { crest: () => '', shirt: () => null, photo: (u) => u, cutout: () => null, full: () => null })
  assert.equal(html.match(/data-row="club"/g).length, clubs.length)
  assert.doesNotMatch(html, /على القمة/)
})
