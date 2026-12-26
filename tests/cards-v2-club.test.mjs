import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CLUB_BUILDERS, clubAbsentV2Card, reasonOf } from '../build/author/cards-v2-club.mjs'
import { leagueTableTonightV2Card } from '../build/author/cards-v2-round.mjs'
import { ROUND_V2_BUILDERS } from '../build/author/round-builders.mjs'
import { CALENDAR, planPosts } from '../build/author/plan.mjs'
import { contentWindow } from '../build/author/window.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'

const ctx = { crest: (c) => `crest:${c}`, shirt: () => null, photo: (u) => u, cutout: (u) => `cut:${u}`, full: () => null, appShot: (n) => n }
const man = (id, club, sel, newsStatus, news) => ({ id, name: `لاعب ${id}`, club, clubShort: 'الزمالك', sel, newsStatus, news, photoUrl: `https://x/players/${id}.jpg` })
const PLAYERS = [
  man(18, 'ZAM', 4.4, 'SUSPENDED', 'موقوف ماتش واحد بعد الطرد.'),
  man(13, 'ZAM', 24.2, 'INJURED', 'مزق عضلي، وهيغيب عن ماتش بيراميدز.'),
  man(260, 'ZAM', 13.6, 'SUSPENDED', 'موقوف ماتش واحد بسبب الإنذار التالت.'),
  man(904, 'ZAM', 0, 'INJURED', 'مصاب، ومش هيلحق ماتش الجولة 13.'),
  man(5, 'ZAM', 40, 'AVAILABLE', null),
  man(266, 'PYR', 0.6, 'INJURED', 'مصاب، ومش هيلحق ماتش الجولة 13.'),
]

test('the reason is a few words out of our own news text, or nothing', () => {
  assert.equal(reasonOf('موقوف ماتش واحد بسبب الإنذار التالت.'), 'الإنذار التالت')
  assert.equal(reasonOf('موقوف ماتش واحد بعد الطرد.'), 'طرد')
  assert.equal(reasonOf('موقوف 3 ماتشات.'), '3 ماتشات')
  assert.equal(reasonOf('موقوف 3 ماتشات، وده التاني فيهم.'), '3 ماتشات')
  assert.equal(reasonOf('إصابة في الرباط الصليبي.'), 'الرباط الصليبي')
  assert.equal(reasonOf('مزق عضلي، وهيغيب عن ماتش بيراميدز.'), 'مزق عضلي')
  assert.equal(reasonOf('مصاب، ومش هيلحق ماتش الجولة 13.'), '')
  assert.equal(reasonOf(null), '')
})

test('a club’s absentees are the ones people own, the most owned first', () => {
  const c = clubAbsentV2Card({ gameweek: 13, club: 'ZAM', players: PLAYERS })
  assert.deepEqual(c.data.rows.map((r) => [r.photo.match(/\d+/)[0], r.status, r.why]), [['13', 'INJURED', 'مزق عضلي'], ['260', 'SUSPENDED', 'الإنذار التالت'], ['18', 'SUSPENDED', 'طرد']])
  assert.match(renderCardHtml(c.card, c.data, ctx), /غيابات الزمالك/)
})

test('a club nobody will miss anyone from has no post', () => {
  assert.throws(() => clubAbsentV2Card({ gameweek: 13, club: 'PYR', players: PLAYERS }), /nobody many own/)
  assert.throws(() => clubAbsentV2Card({ gameweek: 13, club: 'AHL', players: PLAYERS }), /nobody many own/)
})

test('a club whose match is off, or missing from the round, has no absentees post', () => {
  const build = (fixtures) => CLUB_BUILDERS.clubAbsentZAM({ window: { gameweek: 13 }, data: { players: PLAYERS, fixtures } })
  assert.throws(() => build([]), /no match/)
  assert.throws(() => build([{ home: 'PYR', away: 'ZAM', status: 'POSTPONED' }]), /no match/)
  assert.equal(build([{ home: 'PYR', away: 'ZAM', status: 'SCHEDULED' }]).data.club, 'ZAM')
})

/* ── the table on a match night ── */

const row = (club, p) => ({ club, p, w: 1, d: 0, l: 0, gf: 2, ga: 1, pts: 3, clubShort: club })
const fx = (home, away, kickoffAt, status = 'FINISHED') => ({ gw: 13, home, away, kickoffAt, status, homeScore: 1, awayScore: 0, homeClub: { short: home }, awayClub: { short: away } })
const NIGHT = [fx('ENP', 'NBE', '2026-12-27T15:00:00Z'), fx('PYR', 'ZAM', '2026-12-27T18:00:00Z')]
const night = (over = {}) => ROUND_V2_BUILDERS.leagueTableTonightV2({ day: { date: '2026-12-27', fixtures: NIGHT }, data: { standings: ['PYR', 'ZAM', 'ENP', 'NBE'].map((c) => row(c, 1)), seasonFixtures: NIGHT, ...over } })

test('the table goes out the night of the matches and says which', () => {
  assert.equal(night().data.label, 'بعد ماتشات الأحد')
  assert.equal(leagueTableTonightV2Card({ rows: [row('PYR', 13)], date: '2026-12-29T10:00:00Z' }).data.label, 'بعد ماتشات التلات')
})

test('it waits for the last match, and for the table itself to count tonight', () => {
  assert.throws(() => ROUND_V2_BUILDERS.leagueTableTonightV2({ day: { date: '2026-12-27', fixtures: [NIGHT[0], { ...NIGHT[1], status: 'SCHEDULED' }] }, data: {} }), /1 of 2 fixtures/)
  assert.throws(() => night({ standings: [row('PYR', 1), row('ZAM', 0), row('ENP', 1), row('NBE', 1)] }), /ZAM/)
})

/* ── on the calendar ── */

test('before a deadline both big clubs’ absentees go out, with the opponent and the day', () => {
  const next = [fx('PYR', 'ZAM', '2026-12-27T18:00:00Z', 'SCHEDULED'), fx('AHL', 'ITT', '2026-12-28T18:00:00Z', 'SCHEDULED')].map((f) => ({ ...f, homeClub: { short: { PYR: 'بيراميدز', AHL: 'الأهلي' }[f.home] }, awayClub: { short: { ZAM: 'الزمالك', ITT: 'الاتحاد' }[f.away] } }))
  const players = [...PLAYERS, ...PLAYERS.slice(0, 3).map((p) => ({ ...p, club: 'AHL', clubShort: 'الأهلي' }))]
  const window = contentWindow({ gameweek: 13, fixtures: next, previousFixtures: [] })
  const { posts } = planPosts({ window, data: { fixtures: next, players }, authoredAt: '2026-12-27T09:45:00Z' })
  const absent = posts.filter((p) => p.kind === 'clubAbsent')
  assert.deepEqual(absent.map((p) => [p.slotCairo.slice(11, 16), p.caption.split('\n')[0]]), [['12:30', 'غيابات الزمالك قدام بيراميدز 🚑'], ['13:30', 'غيابات الأهلي قدام الاتحاد بكرة 🚑']])
  assert.match(absent[0].caption, /قبل الديدلاين/)
})

test('the table is on every match night and nowhere else', () => {
  const has = (role) => CALENDAR.days[role].some((e) => e.kind === 'leagueTable' || e.kinds?.some((k) => k.kind === 'leagueTable'))
  assert.deepEqual(['deadlineDay', 'matchDay', 'middle', 'offDay', 'settleDay'].map(has), [true, true, false, false, false])
})
