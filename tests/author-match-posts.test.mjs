import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { captionFor } from '../build/author/captions.mjs'
import { contentWindow } from '../build/author/window.mjs'
import { planPosts } from '../build/author/plan.mjs'
import { predictedFixtures } from '../build/author/predict-history.mjs'
import { deadlineStoryV2Card, previewV2Card } from '../build/author/cards-v2-match.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'
import { validateManifest } from '../build/manifest-schema.mjs'

const ctx = { crest: (c) => `crest:${c}`, photo: (u) => u, appShot: (n) => n, cutout: () => null, full: () => null, shirt: () => null }
const text = (c) => renderCardHtml(c.card, c.data, ctx).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/[\u200E\u200F]/g, '').replace(/\s+/g, ' ')

const SHORT = { PYR: 'بيراميدز', ZAM: 'الزمالك', ENP: 'إنبي', NBE: 'البنك الأهلي', GON: 'الجونة', GHZ: 'المحلة' }
const fx = (gw, home, away, kickoffAt, score = null) => ({
  gw, home, away, kickoffAt, homeClub: { short: SHORT[home] }, awayClub: { short: SHORT[away] },
  status: score ? 'FINISHED' : 'SCHEDULED', homeScore: score?.[0] ?? null, awayScore: score?.[1] ?? null,
})
/* GW13's first day: deadline 4:00 PM, kickoffs at 5:00 PM and 8:00 PM Cairo. */
const today = [
  fx(13, 'GON', 'GHZ', '2026-12-27T15:00:00Z'),
  fx(13, 'PYR', 'ZAM', '2026-12-27T18:00:00Z'),
  fx(13, 'ENP', 'NBE', '2026-12-27T18:00:00Z'),
]
const standings = ['PYR', 'ZAM', 'NBE', 'ENP', 'GHZ', 'GON'].map((club, i) => ({ club, pts: 33 - i * 4 }))
const season = [
  fx(9, 'PYR', 'GON', '2026-11-24T15:00:00Z', [3, 0]),
  fx(10, 'ZAM', 'PYR', '2026-12-08T15:00:00Z', [1, 1]),
  fx(11, 'PYR', 'NBE', '2026-12-14T15:00:00Z', [2, 0]),
  fx(12, 'NBE', 'PYR', '2026-12-23T15:00:00Z', [1, 0]),
  fx(9, 'ZAM', 'ENP', '2026-11-25T15:00:00Z', [2, 1]),
  fx(12, 'ZAM', 'GHZ', '2026-12-23T18:00:00Z', [1, 0]),
  ...today,
]
const PUBLISH = '2026-12-27T14:00:00Z'
const preview = (over = {}) => previewV2Card({ gameweek: 13, fixtures: today, standings, seasonFixtures: season, predicted: [], publishAt: PUBLISH, ...over })

test('the preview is the match between the clubs highest in the table', () => {
  const c = preview()
  assert.deepEqual([c.data.home.club, c.data.away.club], ['PYR', 'ZAM'])
  for (const part of ['الجولة 13', 'بيراميدز', 'الزمالك', '8:00 PM', 'الترتيب', 'النقط', 'توقع النتيجة']) assert.ok(text(c).includes(part), part)
  assert.ok(!/ م |العصر/.test(text(c)))
})

test('each side shows its place, its points and its last three results, newest first', () => {
  const { home, away } = preview().data
  assert.deepEqual([home.position, home.points, home.form], [1, 33, ['L', 'W', 'D']])
  assert.deepEqual([away.position, away.points, away.form], [2, 29, ['W', 'D', 'W']])
})

test('with fewer than three results on either side the form row is left out', () => {
  const c = preview({ seasonFixtures: season.slice(0, 4) })
  assert.deepEqual([c.data.home.form, c.data.away.form], [null, null])
  assert.ok(!text(c).includes('آخر 3'))
})

// Owner: no repeats. «Predict the score» on the quiet day before already asked about this one.
test('a match people were already asked to predict is not asked about again', () => {
  assert.deepEqual([preview({ predicted: ['PYR-ZAM'] }).data.home.club], ['ENP'])
  assert.throws(() => preview({ predicted: ['PYR-ZAM', 'ENP-NBE', 'GON-GHZ'] }), /no match/)
})

test('a match that has started by then is not previewed', () => {
  assert.throws(() => preview({ publishAt: '2026-12-27T18:00:00Z' }), /no match/)
})

test('predicted matches are read back from the round’s own posts', () => {
  const posts = [
    { kind: 'predict', source: { data: { home: { club: 'PYR' }, away: { club: 'ZAM' } } } },
    { kind: 'preview', source: { data: { home: { club: 'ENP' }, away: { club: 'NBE' } } } },
  ]
  assert.deepEqual(predictedFixtures([{ gameweek: 13, posts }, { gameweek: 12, posts: [{ kind: 'predict', source: { data: { home: { club: 'GON' }, away: { club: 'GHZ' } } } }] }], 13), ['PYR-ZAM'])
})

test('the deadline story says the time left and the time, on the 12-hour clock', () => {
  const c = deadlineStoryV2Card({ gameweek: 13, deadline: '2026-12-27T14:00:00Z', publishAt: '2026-12-27T12:00:00Z' })
  for (const part of ['ديدلاين الجولة 13', 'فاضل', 'ساعتين', 'PM']) assert.ok(text(c).includes(part), part)
  // The hour itself is lit in lamps, so it is a drawing and not text.
  assert.match(JSON.stringify(c.data), /4:00/)
  assert.doesNotMatch(text(c), /العصر/)
  assert.throws(() => deadlineStoryV2Card({ gameweek: 13, deadline: '2026-12-27T12:00:00Z', publishAt: '2026-12-27T12:00:00Z' }), /passed/)
})

/* ── in the week's plan ── */

const window = contentWindow({ gameweek: 13, fixtures: today, previousFixtures: season.filter((f) => f.gw === 12) })
const plan = (authoredAt) => planPosts({ window, authoredAt, data: { fixtures: today, previousFixtures: [], standings, seasonFixtures: season, predictedFixtures: [] } })
const find = (posts, kind) => posts.filter((p) => p.kind === kind)

test('deadline day carries one preview at 4:00 PM and one story at 2:00 PM', () => {
  const { posts } = plan('2026-12-27T09:00:00Z')
  const [preview, ...more] = find(posts, 'preview')
  assert.deepEqual(more, [])
  assert.deepEqual([preview.id, preview.publishAt, preview.strategy, preview.platform], ['gw13-d3-1600-fb-feed', PUBLISH, 'fb-scheduled', 'facebook'])
  assert.match(preview.caption, /بيراميدز/)

  const [story] = find(posts, 'deadlineStory')
  assert.deepEqual([story.id, story.publishAt, story.strategy, story.platform, story.maxLatenessMinutes], ['gw13-d3-1400-fb-story', '2026-12-27T12:00:00Z', 'fb-story', 'facebook', 20])
  // publish.mjs holds a post with no caption, and would hold the story for ever.
  assert.ok(story.caption.trim())
})

test('the preview waits for the morning, when last night’s table is final', () => {
  const { posts, skipped } = plan('2026-12-26T20:00:00Z')
  assert.deepEqual(find(posts, 'preview'), [])
  assert.ok(skipped.some((s) => s.id === 'gw13-d3-1600' && /too early/.test(s.reason)))
})

test('a story and a preview make a valid manifest once rendered', () => {
  const media = (width, height) => ({ file: 'x.jpg', sha256: 'a'.repeat(64), bytes: 1000, mime: 'image/jpeg', width, height })
  const posts = plan('2026-12-27T09:00:00Z').posts.filter((p) => ['preview', 'deadlineStory'].includes(p.kind))
    .map((p) => ({ ...p, media: p.kind === 'preview' ? media(1080, 1350) : media(1080, 1920) }))
  assert.deepEqual(validateManifest({ schemaVersion: 1, gameweek: 13, authoredAt: '2026-12-27T09:00:00Z', mediaBase: 'x', posts }), [])
})

// A caption the linter refuses throws, and in the planner that would cost the whole week's pass.
const CLUBS = ['أبو قير', 'الأهلي', 'أسيوط', 'سيراميكا', 'إنبي', 'المحلة', 'الجونة', 'الاتحاد', 'المصري', 'مودرن', 'مقاولون', 'البنك', 'بتروجيت', 'بيراميدز', 'القناة', 'سموحة', 'الطلائع', 'دجلة', 'الزمالك', 'زد']

test('the preview and live captions pass for every club in the league', () => {
  for (const [i, home] of CLUBS.entries()) {
    const away = CLUBS[(i + 1) % CLUBS.length]
    const vars = { home, away, club: home, opponent: away, forClub: `ل${home}`, player: 'أحمد شريف', minute: 39, time: '\u200E8:00 PM\u200E', score: `${home} 1 - 0 ${away}` }
    for (const kind of ['preview', 'liveRed', 'liveSecondYellow', 'livePenaltyMiss', 'halfTime', 'lineup', 'incidentCancelled']) {
      for (const variant of [0, 1]) assert.ok(captionFor({ kind, platform: 'facebook', gameweek: 0, dayIndex: variant, vars }), `${kind}: ${home}`)
    }
  }
})

// Both write the ledger. A run checks out the commit it was queued on unless told otherwise, and one
// that waited behind another would read a ledger without that run's posts and send them again.
test('the workflows that post read main as it is when they start', () => {
  for (const name of ['publish', 'author']) {
    const yml = readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), 'utf8')
    assert.match(yml, /- uses: actions\/checkout@v4\n\s+with:\n\s+(?:#.*\n\s+)*ref: main\n/, name)
  }
})
