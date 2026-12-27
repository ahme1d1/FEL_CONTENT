import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CLUB_BUILDERS, clubAbsentV2Card, clubCaptionVars, reasonOf } from '../build/author/cards-v2-club.mjs'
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

/* ── a club's form, scorers and next matches ── */

const SHORT = { AHL: 'الأهلي', ZAM: 'الزمالك', CRA: 'سيراميكا', PYR: 'بيراميدز', ITT: 'الاتحاد', WDY: 'دجلة', GON: 'الجونة' }
const played = (gw, home, away, homeScore, awayScore, kickoffAt, status = 'FINISHED') => ({ gw, home, away, homeScore, awayScore, kickoffAt, status, homeClub: { short: SHORT[home] ?? home }, awayClub: { short: SHORT[away] ?? away } })
const next = (gw, home, away, kickoffAt, status = 'SCHEDULED') => played(gw, home, away, null, null, kickoffAt, status)
const SEASON = [
  played(7, 'AHL', 'MOK', 5, 0, '2026-11-01T18:00:00Z'), played(8, 'MOD', 'AHL', 0, 1, '2026-11-08T18:00:00Z'), played(9, 'AHL', 'PYR', 0, 2, '2026-11-20T18:00:00Z'),
  played(10, 'GHZ', 'AHL', 1, 2, '2026-12-01T18:00:00Z'), played(11, 'AHL', 'ASY', 4, 1, '2026-12-12T18:00:00Z'), played(12, 'CRA', 'AHL', 2, 2, '2026-12-24T18:00:00Z'),
  next(13, 'AHL', 'ITT', '2026-12-28T18:00:00Z'), next(14, 'GON', 'AHL', '2027-01-05T15:00:00Z'), next(14, 'ZAM', 'WDY', '2027-01-04T18:00:00Z'),
  next(15, 'AHL', 'PTJ', '2027-01-28T18:00:00Z', 'POSTPONED'), next(16, 'NBE', 'AHL', '2027-02-01T18:00:00Z'), next(17, 'AHL', 'SMC', '2027-02-06T18:00:00Z'), next(18, 'ZED', 'AHL', '2027-02-12T18:00:00Z'),
  next(15, 'ZED', 'ZAM', '2027-01-27T18:00:00Z'), next(16, 'ZAM', 'MOD', '2027-01-31T15:00:00Z'), next(17, 'ZAM', 'ENP', '2027-02-05T18:00:00Z'),
]
const MONDAY = { date: '2026-12-28', roles: ['match'], fixtures: SEASON.filter((f) => f.gw === 13) }
const html = (source) => renderCardHtml(source.card, source.data, ctx)

test('the form card is the club’s last five results, newest first, its own goals first', () => {
  const c = CLUB_BUILDERS.clubFormAHL({ window: { gameweek: 13 }, day: MONDAY, data: { seasonFixtures: SEASON } })
  assert.equal(c.data.next, 'الاتحاد')
  assert.deepEqual(c.data.rows.map((r) => [r.opponent, r.score, r.result]), [['CRA', '2 - 2', 'D'], ['ASY', '4 - 1', 'W'], ['GHZ', '2 - 1', 'W'], ['PYR', '0 - 2', 'L'], ['MOD', '1 - 0', 'W']])
  assert.match(html(c), /آخر 5 ماتشات/)
  assert.match(html(c), /في الدوري، قبل ماتش الاتحاد/, 'Ahly plays in Africa too, and those matches are not here')
})

test('no form card on a day the club does not play, or before it has five results', () => {
  assert.throws(() => CLUB_BUILDERS.clubFormZAM({ window: { gameweek: 13 }, day: MONDAY, data: { seasonFixtures: SEASON } }), /does not play/)
  assert.throws(() => CLUB_BUILDERS.clubFormAHL({ window: { gameweek: 13 }, day: MONDAY, data: { seasonFixtures: SEASON.slice(2) } }), /4 results/)
})

const scorer = (playerId, goals, assists, club = 'AHL') => ({ playerId, name: `هداف ${playerId}`, club, goals, assists, points: 10 })
const scorersOf = (stats) => CLUB_BUILDERS.clubScorersAHL({ window: { gameweek: 14, deadline: '2027-01-04T14:00:00Z' }, day: { date: '2027-01-01' }, data: { seasonStats: stats, players: [{ id: 9, name: 'أشرف بنشرقي', club: 'AHL', photoUrl: 'https://x/players/9.jpg' }], clubs: [{ id: 'AHL', short: 'الأهلي' }] } })

test('the scorers are the club’s own four, goals first and then assists', () => {
  const c = scorersOf([scorer(1, 2, 0), scorer(9, 5, 3), scorer(3, 4, 3), scorer(4, 2, 1), scorer(5, 1, 6), scorer(6, 9, 9, 'ZAM'), scorer(7, 0, 9)])
  assert.deepEqual(c.data.rows.map((r) => [r.name, r.goals]), [['أشرف بنشرقي', 5], ['هداف 3', 4], ['هداف 4', 2], ['هداف 1', 2]])
  assert.equal(c.data.rows[0].photo, 'https://x/players/9.jpg')
  assert.equal(c.data.label, 'بعد 13 جولة')
  assert.match(html(c), /هدافين الأهلي/)
})

// A January signing brings his season total with him; the goals stay with the club he scored them for.
test('a man’s goals count for the club he scored them for, not the one he is at now', () => {
  const split = (id, club, byClub) => ({ ...scorer(id, byClub.reduce((n, s) => n + s.goals, 0), 0, club), byClub })
  const c = scorersOf([
    split(1, 'AHL', [{ club: 'SMC', goals: 8, assists: 1 }, { club: 'AHL', goals: 1, assists: 0 }]),
    split(2, 'ZAM', [{ club: 'AHL', goals: 4, assists: 2 }]),
    split(3, 'AHL', [{ club: 'AHL', goals: 3, assists: 0 }]),
    split(4, 'AHL', [{ club: 'AHL', goals: 2, assists: 0 }]),
    split(5, 'AHL', [{ club: 'SMC', goals: 5, assists: 0 }]),
  ])
  assert.deepEqual(c.data.rows.map((r) => [r.name, r.goals, r.assists, r.club]), [['هداف 2', 4, 2, 'AHL'], ['هداف 3', 3, 0, 'AHL'], ['هداف 4', 2, 0, 'AHL'], ['هداف 1', 1, 0, 'AHL']])
})

test('too few scorers is no card', () => {
  assert.throws(() => scorersOf([scorer(1, 2, 0), scorer(2, 1, 0), scorer(3, 0, 4)]), /scorers/)
})

test('the next matches are the club’s coming four, without one that was put off', () => {
  const c = CLUB_BUILDERS.clubNextAHL({ window: { gameweek: 14, deadline: '2027-01-04T14:00:00Z' }, day: { date: '2027-01-02' }, publishAt: '2027-01-02T12:00:00Z', data: { seasonFixtures: SEASON, clubs: [{ id: 'AHL', short: 'الأهلي' }] } })
  assert.deepEqual(c.data.rows.map((r) => [r.opponent, r.time]), [['GON', '5:00 PM'], ['NBE', '8:00 PM'], ['SMC', '8:00 PM'], ['ZED', '8:00 PM']])
  assert.equal(c.data.label, 'من الجولة 14')
  assert.match(html(c), /ماتشات الأهلي/)
  assert.match(html(c), /الأربع ماتشات الجاية في الدوري/)
})

/* what each caption adds to its card */

const vars = (source, over = {}) => clubCaptionVars({ source, day: MONDAY, publishAt: '2027-01-02T16:00:00Z', data: { seasonFixtures: SEASON }, ...over })
const scorersCard = (...goals) => ({ card: 'V2_CLUB_SCORERS', data: { club: 'AHL', clubName: 'الأهلي', rows: goals.map((g) => ({ goals: g })) } })

test('the scorers’ caption says how close the race is', () => {
  const gap = (...goals) => vars(scorersCard(...goals)).goalGap
  assert.equal(gap(5, 4, 2, 2), 'الفرق بين الأول والتاني جول واحد بس 🔥')
  assert.equal(gap(6, 4, 2, 2), 'الفرق بين الأول والتاني جولين بس 🔥')
  assert.equal(gap(8, 4, 2, 2), 'الفرق بين الأول والتاني 4 أهداف 🔥')
  assert.equal(gap(4, 4, 2, 2), 'الأول والتاني متساويين في الأهداف 👀')
  assert.equal(gap(3, 3, 3, 2), 'أول تلاتة متساويين في الأهداف 👀')
})

test('the next-matches caption says so when the club is back within two days', () => {
  const back = (club) => vars({ card: 'V2_CLUB_FIXTURES', data: { club, clubName: SHORT[club], rows: [] } }).comesBack
  assert.equal(back('ZAM'), 'هيرجع يلعب في الدوري بعد يومين ⏰')
  assert.equal(back('AHL'), 'ظبّط تبديلاتك عليها ⚽')
})

test('a card that is not about a club’s season adds nothing', () => {
  assert.deepEqual(vars({ card: 'V2_TABLE', data: {} }), {})
})

/* on the calendar */

const GAP14 = contentWindow({ gameweek: 14, fixtures: SEASON.filter((f) => f.gw === 14), previousFixtures: [next(13, 'ZED', 'SMC', '2026-12-29T18:00:00Z')] })
const stats = [scorer(9, 5, 3), scorer(3, 4, 3), scorer(4, 2, 1), scorer(1, 2, 0), ...[3, 3, 3, 2].map((g, i) => scorer(20 + i, g, 0, 'ZAM'))]
const clubPosts = (window, authoredAt, extra = {}) =>
  planPosts({ window, authoredAt, data: { fixtures: SEASON.filter((f) => f.gw === window.gameweek), seasonFixtures: SEASON, seasonStats: stats, players: [], clubs: Object.entries(SHORT).map(([id, short]) => ({ id, short })), ...extra } })
    .posts.filter((p) => ['clubForm', 'clubScorers', 'clubNext'].includes(p.kind))
    .map((p) => [p.slotCairo.slice(0, 16), p.kind, p.source.data.club, p.caption])

test('the break carries each club’s scorers on its second day and its next matches on its third', () => {
  assert.deepEqual(clubPosts(GAP14, '2026-12-31T20:00:00Z').map((p) => p.slice(0, 3)), [['2027-01-01 18:00', 'clubScorers', 'ZAM']])
  assert.deepEqual(clubPosts(GAP14, '2027-01-01T08:00:00Z').map((p) => p.slice(0, 3))[0], ['2027-01-01 12:00', 'clubScorers', 'AHL'])
  const third = clubPosts(GAP14, '2027-01-01T20:00:00Z')
  assert.deepEqual(third.map((p) => p.slice(0, 3)), [['2027-01-02 14:00', 'clubNext', 'AHL'], ['2027-01-02 18:00', 'clubNext', 'ZAM']])
  assert.equal(third[0][3], 'ماتشات الأهلي الجاية في الدوري 🗓️\nظبّط تبديلاتك عليها ⚽')
})

test('a club’s form goes out at 2:00 PM on the day it plays', () => {
  const w = contentWindow({ gameweek: 13, fixtures: [next(13, 'ENP', 'NBE', '2026-12-27T15:00:00Z'), ...SEASON.filter((f) => f.gw === 13)] })
  const [post, ...rest] = clubPosts(w, '2026-12-28T08:00:00Z')
  assert.deepEqual(post.slice(0, 3), ['2026-12-28 14:00', 'clubForm', 'AHL'])
  assert.equal(post[3].replaceAll('\u200E', ''), 'آخر 5 ماتشات للأهلي في الدوري 📋\nبيلعب النهارده مع الاتحاد الساعة 8:00 PM ⏰')
  assert.deepEqual(rest, [])
})
