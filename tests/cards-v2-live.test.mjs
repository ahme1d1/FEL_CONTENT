import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cancelledCaption, correctedCaption, fullTimeCard, fullTimeCaption, fullTimeCorrectedCaption, goalCard, goalCaption } from '../build/author/cards-v2-live.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'
import { lintCaption } from '../build/lint-copy.mjs'
import { readFileSync } from 'node:fs'

const RULES = JSON.parse(readFileSync(new URL('../build/copy-rules.json', import.meta.url), 'utf8'))
const ctx = { crest: (c) => `crest:${c}`, photo: (u) => u, appShot: (n) => n, cutout: () => null, full: () => null, shirt: () => null }
const fixture = { gw: 12, home: 'ZAM', away: 'TLG', homeClub: { short: 'الزمالك' }, awayClub: { short: 'طلائع الجيش' } }
const goal = (over = {}) => ({ kind: 'goal', side: 'home', club: 'ZAM', playerId: 1, name: 'عدي الدباغ', minute: "37'", at: '2026-12-23T18:37:00Z', ...over })
const player = { id: 9, name: 'عدي الدباغ', club: 'ZAM', pos: 'FWD', photoUrl: 'https://api.example/9.jpg' }
const card = (over = {}) => goalCard({ fixture, goal: goal(), number: 1, homeScore: 1, awayScore: 0, player, ...over })
const html = (c) => renderCardHtml(c.card, c.data, ctx)
const text = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('a goal card says who scored, when, for whom and the score', () => {
  const t = text(html(card()))
  for (const part of ['جوووول', 'عدي الدباغ', 'د 37', 'الهدف الأول للزمالك', '+4']) assert.ok(t.includes(part), part)
  assert.match(html(card()), /src="https:\/\/api\.example\/9\.jpg"/)
})

// 6 for a keeper or a defender, 5 for a midfielder, 4 for a forward: FEL_CORE GOAL_POINTS.
test('the points for a goal follow the scorer’s position', () => {
  const points = (pos) => card({ player: { ...player, pos } }).data.points
  assert.deepEqual(['GK', 'DEF', 'MID', 'FWD'].map(points), ['+6', '+6', '+5', '+4'])
})

test('a scorer we cannot match keeps his name and claims no points and no face', () => {
  const c = card({ player: null })
  assert.equal(c.data.scorer.name, 'عدي الدباغ')
  assert.equal(c.data.points, null)
  assert.ok(!text(html(c)).includes('نقاط'))
  assert.match(html(c), /crest:ZAM/)
})

test('an own goal says so, costs two points and is not celebrated as his goal', () => {
  const c = goalCard({
    fixture, goal: goal({ kind: 'own', side: 'home', club: 'TLG', name: 'محمد سمير' }), number: 1, homeScore: 1, awayScore: 0,
    player: { ...player, name: 'محمد سمير', club: 'TLG', pos: 'DEF' },
  })
  const t = text(html(c))
  assert.ok(t.includes('هدف عكسي'))
  assert.ok(!t.includes('جوووول'))
  assert.ok(t.includes('الهدف الأول للزمالك'))
  assert.equal(c.data.points, '-2')
})

test('a penalty is named on the card', () => {
  assert.ok(text(html(card({ goal: goal({ kind: 'penalty' }) }))).includes('ضربة جزاء'))
})

test('a club without «ال» takes its own preposition', () => {
  const away = { ...fixture, away: 'ASY', awayClub: { short: 'أسيوط' } }
  const c = goalCard({ fixture: away, goal: goal({ side: 'away', club: 'ASY' }), number: 2, homeScore: 1, awayScore: 2, player: null })
  assert.ok(text(html(c)).includes('الهدف التاني لأسيوط'))
})

/* ── full time ── */

const goals = [goal(), goal({ side: 'away', club: 'TLG', name: 'رجب عمران', minute: "60'" }), goal({ kind: 'own', club: 'TLG', name: 'محمد سمير', minute: "90+2'" })]

test('the full-time card lists every scorer under the side the goal counted for', () => {
  const c = fullTimeCard({ fixture, match: { homeScore: 2, awayScore: 1, goals }, withScorers: true, players: [player] })
  assert.deepEqual(c.data.homeGoals.map((g) => [g.name, g.minute, g.note]), [['عدي الدباغ', "37'", ''], ['محمد سمير', "90+2'", 'عكسي']])
  assert.deepEqual(c.data.awayGoals.map((g) => g.name), ['رجب عمران'])
  const t = text(html(c))
  for (const part of ['نهاية المباراة', 'الزمالك', 'طلائع الجيش', 'رجب عمران']) assert.ok(t.includes(part), part)
})

test('a goalless draw says so instead of leaving a hole', () => {
  const c = fullTimeCard({ fixture, match: { homeScore: 0, awayScore: 0, goals: [] }, withScorers: true, players: [] })
  assert.ok(text(html(c)).includes('من غير أهداف'))
})

test('without agreed scorers the card carries the score alone', () => {
  const c = fullTimeCard({ fixture, match: { homeScore: 2, awayScore: 0, goals }, withScorers: false, players: [] })
  assert.deepEqual([c.data.homeGoals, c.data.awayGoals], [[], []])
  const t = text(html(c))
  assert.ok(!t.includes('عدي الدباغ'))
  assert.ok(!t.includes('من غير أهداف'))
})

/* ── captions ── */

test('every live caption passes the house rules and names the real score', () => {
  const kinds = ['goal', 'penalty', 'own']
  const captions = [
    ...kinds.flatMap((kind) => [1, 2, 3].map((number) => goalCaption({ fixture, goal: goal({ kind }), number, homeScore: number, awayScore: 0 }))),
    ...[[2, 1], [0, 0], [1, 1]].map(([homeScore, awayScore]) => fullTimeCorrectedCaption({ fixture, match: { homeScore, awayScore } })),
    cancelledCaption({ fixture, homeScore: 0, awayScore: 0 }),
    correctedCaption({ fixture, goal: goal(), number: 1, homeScore: 1, awayScore: 0 }),
  ]
  for (const c of captions) {
    assert.deepEqual(lintCaption({ text: c, platform: 'facebook', rules: RULES }).findings, [], c)
    assert.ok(!/[{}]/.test(c), c)
  }
  // Spaces around the hyphen keep each number beside its own club in right-to-left text.
  const c = correctedCaption({ fixture, goal: goal({ minute: "90+1'" }), number: 1, homeScore: 1, awayScore: 0 })
  assert.ok(c.includes('الزمالك 1 - 0 طلائع الجيش'), c)
  assert.ok(c.includes('الدقيقة \u200E90+1\u200E') && !c.includes("'"), c)
})

// After an Arabic letter, bare «90+1» is drawn as «1+90».
test('added time is held left to right on the card', () => {
  assert.match(html(card({ goal: goal({ minute: "90+1'" }) })), /<span dir="ltr"[^>]*>90\+1<\/span>/)
})

// «هدف عكسي لأسيوط» can be read as Asyut putting it in their own net.
test('an own-goal caption says whose favour it went in', () => {
  const c = goalCaption({ fixture, goal: goal({ kind: 'own', club: 'TLG' }), number: 1, homeScore: 1, awayScore: 0, player: null })
  assert.ok(c.startsWith('هدف عكسي لصالح الزمالك'), c)
})

test('the caption spells the scorer the way the card does', () => {
  const input = { fixture, goal: goal({ name: 'عُدي الدباغ' }), number: 1, homeScore: 1, awayScore: 0, player }
  assert.equal(goalCard(input).data.scorer.name, 'عدي الدباغ')
  assert.ok(correctedCaption(input).includes('عدي الدباغ'))
})

// The card has the names and the score, so the words say only what the goal did (owner, 2026-12-26).
test('a goal is one shout, and says when it levels the match or takes the lead back', () => {
  const at = (side, homeScore, awayScore) => goalCaption({ fixture, goal: goal({ side, club: side === 'home' ? 'ZAM' : 'TLG' }), number: 1, homeScore, awayScore, assist: 'أحمد زيزو' })
  assert.equal(at('home', 1, 0), 'جوووووول للزمالك ⚽🔥')
  assert.equal(at('home', 3, 0), 'جوووووول للزمالك ⚽🔥')
  assert.equal(at('away', 1, 1), 'جوووووول التعادل لطلائع الجيش ⚽🔥')
  assert.equal(at('home', 2, 1), 'جوووووول التقدم للزمالك ⚽🔥')
  assert.equal(at('away', 3, 1), 'جوووووول لطلائع الجيش ⚽🔥')
})

test('full time says it ended and that the bonus is coming; a corrected result carries the score', () => {
  assert.equal(fullTimeCaption({ bonusFollows: true }), 'الماتش خلص ✅\nالنقاط الإضافية بعد شوية ⏰')
  assert.equal(fullTimeCaption({ bonusFollows: false }), 'الماتش خلص ✅', 'no promise of a post that is switched off')
  assert.match(fullTimeCorrectedCaption({ fixture, match: { homeScore: 2, awayScore: 1 } }), /الزمالك 2 - 1 طلائع الجيش/)
})

test('a player name reaches the card as text, never as markup', () => {
  assert.ok(!html(card({ goal: goal({ name: '<b>x</b>' }), player: null })).includes('<b>x</b>'))
})

/* ── assists (owner, 2026-12-23) ── */

const maker = { id: 10, name: 'أحمد زيزو', club: 'ZAM', pos: 'MID', photoUrl: 'https://api.example/10.jpg' }

test('a goal card names who made the goal and his three points', () => {
  const c = card({ assist: 'أحمد زيزو', assister: maker })
  const t = text(html(c))
  for (const part of ['أسيست', 'أحمد زيزو', '+3']) assert.ok(t.includes(part), part)
  assert.match(html(c), /src="https:\/\/api\.example\/10\.jpg"/)
  assert.ok(!text(html(card())).includes('أسيست'))
})

test('an assister we cannot match is named without points', () => {
  const t = text(html(card({ assist: 'لاعب جديد', assister: null })))
  assert.ok(t.includes('لاعب جديد') && !t.includes('+3'))
})

test('the full-time card puts each assist under its goal', () => {
  const withAssist = [{ ...goals[0], assist: 'أحمد زيزو' }, goals[1], goals[2]]
  const c = fullTimeCard({ fixture, match: { homeScore: 2, awayScore: 1, goals: withAssist }, withScorers: true, players: [player, maker] })
  assert.deepEqual(c.data.homeGoals.map((g) => g.assist), ['أحمد زيزو', null])
  assert.ok(text(html(c)).includes('أسيست أحمد زيزو'))
})

test('the substitutes keep clear of a large photo, and use the full width beside a small one', () => {
  const data = { gameweek: 'الجولة 13', club: 'ZAM', clubName: 'الزمالك', time: '8:00 PM', subs: [{ name: 'محمد عواد' }], lines: [[{ name: 'محمد شحاتة', number: 17, photo: 'https://x/players/14.jpg', sel: 9 }]] }
  const draw = (full) => renderCardHtml('V2_LINEUP', data, { crest: () => '', shirt: () => null, photo: (u) => u, cutout: () => 'cut', full: () => full })
  const width = (html) => Number(/max-width:(\d+)px[^>]*>(?:<span[^>]*>)?محمد عواد/.exec(html)?.[1])
  assert.ok(width(draw('studio')) < width(draw(null)))
})

test('a picture cut at its side is used by the line-up, before any other', () => {
  const data = { gameweek: 'الجولة 13', club: 'ZAM', clubName: 'الزمالك', time: '8:00 PM', lines: [[{ name: 'شيكو بانزا', number: 32, photo: 'https://x/players/260.jpg', sel: 9 }]] }
  const html = renderCardHtml('V2_LINEUP', data, { crest: () => '', shirt: () => null, photo: (u) => u, cutout: () => 'small', full: () => 'studio', side: () => 'edge' })
  assert.match(html, /src="edge"/)
  assert.doesNotMatch(html, /src="(small|studio)"/)
})
