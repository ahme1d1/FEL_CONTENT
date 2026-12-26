import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  halfTimeCaption, halfTimeCard, halfTimeCorrectedCaption, incidentCancelledCaption, lineupBothCaption, lineupBothCard, lineupCaption, lineupCard, penaltyMissCaption, penaltyMissCard, redCaption, redCard,
} from '../build/author/cards-v2-incidents.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'
import { lintCaption } from '../build/lint-copy.mjs'

const RULES = JSON.parse(readFileSync(new URL('../build/copy-rules.json', import.meta.url), 'utf8'))
const ctx = { crest: (c) => `crest:${c}`, shirt: (c) => `shirt:${c}`, photo: (u) => u, appShot: (n) => n, cutout: () => null, full: () => null }
const fixture = {
  gw: 12, home: 'ZAM', away: 'TLG', kickoffAt: '2026-12-23T18:00:00Z',
  homeClub: { short: 'الزمالك' }, awayClub: { short: 'طلائع الجيش' },
}
const html = (c) => renderCardHtml(c.card, c.data, ctx)
const text = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/[\u200E\u200F]/g, '').replace(/\s+/g, ' ')
const has = (c, parts) => { const t = text(html(c)); for (const p of parts) assert.ok(t.includes(p), `«${p}» missing from ${t}`) }
const player = { id: 9, name: 'أحمد شريف', club: 'ZAM', pos: 'FWD', photoUrl: 'https://api.example/9.jpg' }
const score = { homeScore: 1, awayScore: 0 }
const red = (over = {}) => ({ kind: 'red', side: 'home', club: 'ZAM', playerId: 5, name: 'أحمد شريف', minute: "39'", ...over })
const miss = { side: 'home', name: 'اشرف بنشرقي', minute: 7 }

test('a red card says who, for whom, when, and what it costs', () => {
  const c = redCard({ fixture, incident: red(), player })
  has(c, ['طرد', 'أحمد', 'شريف', 'الزمالك × طلائع الجيش', 'د 39', '-3', 'نقاط'])
  assert.match(html(c), /api\.example\/9\.jpg/)
  assert.ok(!text(html(c)).includes('إنذار تاني'))
})

// Our scoring gives a second yellow -3 and nothing for the yellows: أحمد شريف, GW12, yellow 0, red 1.
test('a second yellow says so and costs the same three points', () => {
  has(redCard({ fixture, incident: red({ kind: 'secondYellow' }), player }), ['إنذار تاني', '-3'])
})

test('a man we cannot match keeps the source’s name, his club and no position', () => {
  const c = redCard({ fixture, incident: red({ name: 'لاعب جديد' }), player: null })
  assert.equal(c.data.player.meta, 'الزمالك')
  has(c, ['لاعب جديد', '-3'])
})

test('a missed penalty names the taker and the two points it costs', () => {
  const c = penaltyMissCard({ fixture, incident: miss, player: { ...player, name: 'أشرف بنشرقي' } })
  has(c, ['ضربة جزاء', 'ضايعة', 'أشرف بنشرقي', 'د 7', '-2', 'لكل اللي معاه بنشرقي'])
})

// Neither site says whether it was saved or went wide, so no card may.
test('a missed penalty never claims a save', () => {
  const c = penaltyMissCard({ fixture, incident: miss, player: null })
  assert.ok(!/تصدى|تصدي|\+5/.test(text(html(c)) + penaltyMissCaption({ fixture, incident: miss, player: null, ...score })))
})

test('half time shows the score by each club and asks for the best player', () => {
  const c = halfTimeCard({ fixture, ...score })
  has(c, ['بين الشوطين', 'الزمالك', 'طلائع الجيش', 'مين أحسن لاعب في الشوط الأول؟'])
  assert.deepEqual([c.data.homeScore, c.data.awayScore], [1, 0])
})

const men = (...names) => names.map((name, i) => ({ playerId: i, name }))
const lineup = { formation: '4-2-3-1', lines: [men('مهدي سليمان'), men('محمد فرج', 'محمد إسماعيل', 'محمود حمدي الونش', 'محمود بنتايك'), men('محمد شحاتة', 'أحمد ربيع'), men('عدي الدباغ', 'عبد الله السعيد', 'شيكو بانزا'), men('أحمد شريف')] }

test('a line-up card puts the striker on top and the keeper at the bottom', () => {
  const c = lineupCard({ fixture, side: 'home', lineup, players: [player] })
  assert.deepEqual(c.data.lines.map((l) => l.length), [1, 3, 2, 4, 1])
  assert.equal(c.data.lines.at(-1)[0].name, 'مهدي سليمان')
  // The poster names all eleven; the big man is drawn apart from the list.
  has(c, ['مهدي سليمان', 'عبد الله السعيد', 'شيكو بانزا', 'تشكيل الزمالك', '8:00 PM'])
})

test('a line-up uses our own spelling of a name we know', () => {
  const ours = { ...player, name: 'عُدي الدبّاغ', pos: 'MID' }
  const c = lineupCard({ fixture, side: 'home', lineup, players: [ours] })
  assert.equal(c.data.lines[1][0].name, 'عُدي الدبّاغ')
})

test('the poster gets the numbers, the captain, the photos and the bench', () => {
  const full = { ...lineup, lines: lineup.lines.map((l) => l.map((p) => (p.name === 'عدي الدباغ' ? { ...p, number: 98, captain: true } : p))), subs: men('محمد عواد') }
  const { data } = lineupCard({ fixture, side: 'home', lineup: full, players: [{ ...player, name: 'عدي الدباغ', photoUrl: 'https://x/players/17.jpg', sel: 13 }], recentStars: ['أحمد شريف'] })
  const him = data.lines.flat().find((p) => p.name === 'عدي الدباغ')
  assert.deepEqual([him.number, him.captain, him.photo, him.sel], [98, true, 'https://x/players/17.jpg', 13])
  assert.deepEqual([data.subs.map((p) => p.name), data.opponent, data.recentStars], [['محمد عواد'], 'TLG', ['أحمد شريف']])
})

test('one card for both clubs names all twenty-two, keeper first', () => {
  const c = lineupBothCard({ fixture, lineups: { home: lineup, away: { ...lineup, lines: [men('عمر رضوان'), ...lineup.lines.slice(1)] } }, players: [] })
  assert.equal(c.card, 'V2_LINEUP_BOTH')
  assert.deepEqual([c.data.home.men.length, c.data.away.men.length], [11, 11])
  assert.deepEqual([c.data.home.men[0].name, c.data.away.men[0].name], ['مهدي سليمان', 'عمر رضوان'])
  has(c, ['عمر رضوان', 'الزمالك', 'طلائع الجيش', '8:00 PM'])
})

/* ── captions ── */

const HOUR_BEFORE = Date.parse(fixture.kickoffAt) - 57 * 60_000
const captions = {
  red: redCaption({ fixture, incident: red(), player, ...score }),
  secondYellow: redCaption({ fixture, incident: red({ kind: 'secondYellow' }), player, ...score }),
  miss: penaltyMissCaption({ fixture, incident: miss, player: null, ...score }),
  half: halfTimeCaption({ fixture, ...score }),
  halfCorrected: halfTimeCorrectedCaption({ fixture, ...score }),
  lineup: lineupCaption({ fixture, side: 'home', now: HOUR_BEFORE }),
  lineupBoth: lineupBothCaption({ fixture, now: HOUR_BEFORE }),
  cancelled: incidentCancelledCaption({ fixture, ...score }),
}

test('every caption passes the linter and leaves no placeholder', () => {
  for (const [name, caption] of Object.entries(captions)) {
    const { findings } = lintCaption({ text: caption, platform: 'facebook', rules: RULES, allowQuestion: name === 'half' })
    assert.deepEqual(findings, [], `${name}: ${caption}`)
    assert.doesNotMatch(caption, /[{}]|undefined|null/, name)
  }
})

test('the captions carry the names, the minute and the score', () => {
  assert.match(captions.red, /أحمد شريف/)
  assert.match(captions.red, /39/)
  assert.match(captions.red, /الزمالك 1 - 0 طلائع الجيش/)
  assert.match(captions.secondYellow, /الإنذار التاني/)
})

// The card carries the rest (owner, 2026-12-26).
test('a missed penalty, half time and a line-up are one short announcement', () => {
  assert.equal(captions.miss, 'ضربة جزاء ضايعة للزمالك ❌')
  assert.equal(captions.half, 'الشوط الأول خلص ⏱️')
  assert.equal(captions.lineup, 'تشكيل الزمالك قدام طلائع الجيش 📋\nالماتش بعد ساعة ⏰')
  assert.equal(captions.lineupBoth, 'تشكيل الزمالك وطلائع الجيش 📋\nالماتش بعد ساعة ⏰')
})

test('a line-up that comes late says the time, not «in an hour»', () => {
  assert.match(lineupCaption({ fixture, side: 'home', now: Date.parse(fixture.kickoffAt) - 20 * 60_000 }), /الماتش الساعة \u200E8:00 PM/)
})

test('a corrected half-time caption carries the right score, because the picture cannot', () => {
  assert.match(captions.halfCorrected, /الزمالك 1 - 0 طلائع الجيش/)
})
