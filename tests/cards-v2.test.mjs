import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { matchdayV2Card, resultsV2Card } from '../build/author/cards-v2.mjs'
import { renderCardHtml, V2_CARDS } from '../build/cards-v2/templates/index.mjs'
import { planRenders } from '../build/render-plan.mjs'

// The API's own fixture shape (/fixtures?gw=12), trimmed to what the cards read.
const fixture = (home, away, kickoffAt, over = {}) => ({
  home,
  away,
  homeClub: { id: home, short: { ABQ: 'أبو قير', WDY: 'دجلة', AHL: 'الأهلي', ASY: 'أسيوط', SMC: 'سموحة', ZAM: 'الزمالك' }[home] ?? home },
  awayClub: { id: away, short: { ABQ: 'أبو قير', WDY: 'دجلة', AHL: 'الأهلي', ASY: 'أسيوط', SMC: 'سموحة', ZAM: 'الزمالك' }[away] ?? away },
  kickoffAt,
  status: 'SCHEDULED',
  homeScore: null,
  awayScore: null,
  ...over,
})

/* ─────────────────────────── builders ─────────────────────────── */

test('a v2 matchday source carries data, not numbered slots', () => {
  const src = matchdayV2Card({
    gameweek: 12,
    fixtures: [fixture('ABQ', 'WDY', '2026-12-22T15:00:00Z'), fixture('AHL', 'ASY', '2026-12-22T18:00:00Z')],
  })
  assert.equal(src.card, 'V2_MATCHDAY')
  assert.equal(src.engine, 'v2')
  assert.equal(src.slug, 'matchday')
  assert.deepEqual(src.data, {
    gameweek: 'الجولة 12',
    day: 'التلات',
    date: '22 ديسمبر',
    fixtures: [
      { home: 'ABQ', homeName: 'أبو قير', away: 'WDY', awayName: 'دجلة', time: '5:00 PM' },
      { home: 'AHL', homeName: 'الأهلي', away: 'ASY', awayName: 'أسيوط', time: '8:00 PM' },
    ],
  })
})

// v1 needed a prebuilt card per row count and refused anything else. v2 lays out any count.
test('any number of fixtures from one to ten fits one v2 card', () => {
  for (const n of [1, 5, 7, 10]) {
    const fixtures = Array.from({ length: n }, () => fixture('SMC', 'ZAM', '2026-12-23T18:00:00Z'))
    assert.equal(matchdayV2Card({ gameweek: 12, fixtures }).data.fixtures.length, n)
  }
})

test('no fixtures is refused rather than drawn as an empty card', () => {
  assert.throws(() => matchdayV2Card({ gameweek: 12, fixtures: [] }), /fixtures/)
})

test('a results source carries both scores for every match', () => {
  const src = resultsV2Card({
    gameweek: 11,
    fixtures: [fixture('AHL', 'ASY', '2026-12-14T18:00:00Z', { status: 'FINISHED', homeScore: 4, awayScore: 1 })],
  })
  assert.equal(src.card, 'V2_RESULTS')
  assert.deepEqual(src.data.fixtures[0], { home: 'AHL', homeName: 'الأهلي', away: 'ASY', awayName: 'أسيوط', homeScore: 4, awayScore: 1 })
  assert.equal(src.data.day, 'الاتنين')
})

// A blank score is the one results mistake nobody forgives.
test('a results card refuses a match without a final score', () => {
  const unplayed = fixture('AHL', 'ASY', '2026-12-14T18:00:00Z')
  assert.throws(() => resultsV2Card({ gameweek: 11, fixtures: [unplayed] }), /not finished/)
})

/* ─────────────────────────── templates ─────────────────────────── */

const ctx = { crest: (code) => `data:image/png;base64,${code}`, photo: () => '' }

test('the fixture cards have templates', () => {
  assert.ok(V2_CARDS.V2_MATCHDAY && V2_CARDS.V2_RESULTS)
})

test('the matchday template draws one row per fixture, right to left, in Alexandria', () => {
  const src = matchdayV2Card({
    gameweek: 12,
    fixtures: [fixture('ABQ', 'WDY', '2026-12-22T15:00:00Z'), fixture('AHL', 'ASY', '2026-12-22T18:00:00Z')],
  })
  const html = renderCardHtml(src.card, src.data, ctx)
  assert.match(html, /dir="rtl"/)
  assert.match(html, /Alexandria/)
  assert.equal((html.match(/data-row="fixture"/g) ?? []).length, 2)
  for (const word of ['أبو قير', 'دجلة', 'الأهلي', 'أسيوط', '5:00', 'الجولة 12', 'التلات']) assert.ok(html.includes(word), word)
  assert.ok(html.includes('data:image/png;base64,ABQ'))
})

// Club names come from our API, but manager team names are typed by users; nothing reaches the
// card as markup.
test('text is escaped before it reaches the card', () => {
  const src = matchdayV2Card({ gameweek: 12, fixtures: [fixture('<b>X</b>', 'ZAM', '2026-12-23T18:00:00Z')] })
  const html = renderCardHtml(src.card, src.data, ctx)
  assert.ok(!html.includes('<b>X</b>'))
  assert.ok(html.includes('&lt;b&gt;X&lt;/b&gt;'))
})

test('the results template shows each score with the home side on the right', () => {
  const src = resultsV2Card({
    gameweek: 11,
    fixtures: [fixture('AHL', 'ASY', '2026-12-14T18:00:00Z', { status: 'FINISHED', homeScore: 4, awayScore: 1 })],
  })
  const html = renderCardHtml(src.card, src.data, ctx)
  // Laid out left-to-right inside the RTL card: away score, dash, home score.
  assert.match(html, /dir="ltr"[^>]*>\s*1\s*<span[^>]*>–<\/span>\s*4\s*</)
})

test('an unknown v2 card is an error, not a blank image', () => {
  assert.throws(() => renderCardHtml('V2_NOPE', {}, ctx), /V2_NOPE/)
})

/* ─────────────────────────── render plan ─────────────────────────── */

test('a v2 post becomes a v2 render job carrying its data', () => {
  const src = matchdayV2Card({ gameweek: 12, fixtures: [fixture('ABQ', 'WDY', '2026-12-22T15:00:00Z')] })
  const manifest = { posts: [{ id: 'gw12-d3-1200-fb-feed', slotCairo: '2026-12-22 12:00 Africa/Cairo', source: src }] }
  const [group] = planRenders(manifest)
  assert.equal(group.job.engine, 'v2')
  assert.equal(group.job.card, 'V2_MATCHDAY')
  assert.deepEqual(group.job.data, src.data)
  assert.equal(group.slug, 'matchday')
})

// A ten-match day once pushed its last row onto the footer line. Rows plus gaps must fit the
// list space for every count a card accepts.
test('every fixture count from one to ten fits the list space', async () => {
  const { rowHeight } = await import('../build/cards-v2/theme.mjs')
  for (let n = 1; n <= 10; n += 1) {
    const gap = n > 6 ? 10 : 18
    const h = rowHeight(n, { available: 772, gap })
    assert.ok(n * h + (n - 1) * gap <= 772, `${n} rows: ${n * h + (n - 1) * gap}px`)
  }
})

test('every club with a badge has a shirt for the pitch cards', () => {
  const codes = (dir) => readdirSync(new URL(`../build/cards-v2/assets/${dir}/`, import.meta.url)).filter((f) => f.endsWith('.png')).sort()
  assert.deepEqual(codes('shirts'), codes('crests'))
})
