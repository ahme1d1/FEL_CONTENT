import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateManifest } from '../build/manifest-schema.mjs'
import { contentWindow } from '../build/author/window.mjs'
import { CALENDAR, buildManifest, mergePosts, planPosts, primaryRole } from '../build/author/plan.mjs'
import { applyHumanCaptions, missingCaptions } from '../build/author/captions.mjs'

const CLUBS = { AHL: 'الأهلي', ZAM: 'الزمالك', PYR: 'بيراميدز', ENP: 'إنبي' }
const fx = (home, away, kickoffAt, over = {}) => ({
  home,
  away,
  homeClub: { id: home, short: CLUBS[home] },
  awayClub: { id: away, short: CLUBS[away] },
  kickoffAt,
  status: 'SCHEDULED',
  homeScore: null,
  awayScore: null,
  ...over,
})

const GW4 = [
  fx('AHL', 'ZAM', '2026-09-07T14:00:00.000Z'),
  fx('PYR', 'ENP', '2026-09-07T17:00:00.000Z'),
  fx('AHL', 'ENP', '2026-09-08T17:00:00.000Z'),
  fx('ZAM', 'PYR', '2026-09-08T18:00:00.000Z'),
]
const GW3_TAIL = [fx('AHL', 'ZAM', '2026-09-02T17:00:00.000Z')]

const player = (over = {}) => ({ playerId: 1, name: 'إمام عاشور', club: 'AHL', pos: 'MID', points: 10, ...over })
const squad = () =>
  Object.entries({ GK: 2, DEF: 6, MID: 6, FWD: 4 }).flatMap(([pos, n]) =>
    Array.from({ length: n }, (_, i) => player({ playerId: `${pos}${i}`, pos, points: 10 - i })),
  )

const DATA = {
  // The round's own fixtures: the v2 build-up card draws them.
  fixtures: GW4,
  captainCandidates: Array.from({ length: 8 }, (_, i) => player({ playerId: i, name: `لاعب رقم ${i}` })),
  standings: Array.from({ length: 20 }, (_, i) => ({ club: 'AHL', clubShort: 'الأهلي', p: 4, pts: 12 - i })),
  gwStandings: [1, 2, 3].map((n) => ({ name: `مدير ${n}`, teamName: `فريق ${n}`, gwPts: 90 - n })),
  topPlayers: squad().map((p) => ({ ...p, clubShort: 'الأهلي' })),
  priceChanges: null,
  // The weekly shirt goes to the highest scorer who played NO chip, so he is deliberately NOT
  // `gwStandings[0]` here — on the round this fixture is modelled on, the board leader had played
  // Bench Boost and the shirt belonged to the manager at rank 4.
  shirtWinner: { gw: 4, name: 'كيرلس ممدوح', teamName: 'الزمالك', gwPts: 84, xi: [] },
}

const WINDOW = contentWindow({ gameweek: 4, fixtures: GW4, previousFixtures: GW3_TAIL })
const AUTHORED = '2026-09-01T09:00:00Z'
const plan = (over = {}) => planPosts({ window: WINDOW, data: DATA, authoredAt: AUTHORED, ...over })

// ── the weekly shirt ──────────────────────────────────────────────────────────
// The prize card congratulates a manager and promises him his club's shirt. That prize is the
// chip-free top scorer's, so every surface of the post — the feed card, the story card and the
// caption — must name the same man, and none of them may resolve him from the board. All three
// used to do it differently: the card read the settled rank 1, the caption and the story read the
// LIVE board's rank 1. On GW4 that published a Bench Boost manager on 93 points to Facebook and
// Instagram, for a prize that was the chip-free manager's at rank 4.

/** 10:30 AM Cairo on the settle day: the first pass that may write the Facebook backup. */
const SETTLE_MORNING = '2026-09-09T07:30:00Z'
const prizePosts = (posts) => posts.filter((p) => String(p.source?.slug ?? '').startsWith('winner'))

test('every surface of the prize post names the chip-free winner, never the board leader', () => {
  const { posts } = plan({ authoredAt: SETTLE_MORNING })
  const prize = prizePosts(posts)
  assert.ok(prize.length >= 2, 'the settle day plans a prize post per platform')

  for (const post of prize) {
    const texts = JSON.stringify(post.source.texts)
    assert.ok(texts.includes('كيرلس ممدوح'), `${post.id} names the shirt winner`)
    assert.equal(texts.includes('مدير 1'), false, `${post.id} must not name the board leader`)
    assert.ok(post.caption.includes('كيرلس ممدوح'), `${post.id}'s caption names the same man`)
    assert.equal(post.caption.includes('مدير 1'), false)
  }
})

// No fallback. Falling back to the board "to keep a prize post on a round whose winner read
// failed" is what made the wrong name publishable: that row is rank 1, provisional before
// settlement and chip-inclusive always. No post is the correct outcome.
test('a round with no chip-free winner plans no prize post rather than naming rank 1', () => {
  const { posts } = plan({ authoredAt: SETTLE_MORNING, data: { ...DATA, shirtWinner: null } })
  assert.deepEqual(prizePosts(posts), [])
  assert.equal(JSON.stringify(posts).includes('مدير 1'), true, 'the podium still names the board')
})

// The correction must not spill onto the ranking cards. Rank is rank: the podium names whoever
// actually scored most, chips and all, exactly as the leaderboard does.
test('the podium still ranks the board, chips and all', () => {
  const { posts } = plan({ authoredAt: SETTLE_MORNING })
  const podium = posts.find((p) => p.source?.slug === 'podium')
  assert.ok(podium, 'the settle day plans a podium')
  assert.ok(JSON.stringify(podium.source.data).includes('مدير 1'))
})

// The after-match job posts both the night the round settles (live/round-night.mjs). Noon is for a night it missed.
const settleMorning = (over = {}) => {
  return plan({ authoredAt: SETTLE_MORNING, data: { ...DATA, ...over } }).posts.filter((p) => ['winner', 'podium'].includes(p.kind)).map((p) => [p.kind, p.platform])
}

test('a winner already named last night is not named again at noon', () => {
  assert.deepEqual(settleMorning({ postedRound: ['winner', 'podium'] }), [['winner', 'tiktok']])
  assert.deepEqual(settleMorning({ postedRound: ['winner'] }), [['winner', 'tiktok'], ['podium', 'facebook']])
})

// Its caption is «بعد شوية نعرف مين كسب التيشيرت».
test('a results card that is still missing when the winner is out stays off Facebook', () => {
  const day = WINDOW.days.find((d) => d.date === '2026-09-08')
  const over = { ...day, fixtures: day.fixtures.map((f) => ({ ...f, status: 'FINISHED', homeScore: 1, awayScore: 0 })) }
  const window = { ...WINDOW, days: WINDOW.days.map((d) => (d === day ? over : d)) }
  const results = (postedRound) => plan({ window, authoredAt: '2026-09-08T21:40:00Z', data: { ...DATA, postedRound } }).posts.filter((p) => p.kind === 'resultsFinal').map((p) => p.platform)
  assert.deepEqual(results([]), ['facebook', 'tiktok'])
  assert.deepEqual(results(['winner']), ['tiktok'])
})

test('a night with no winner post is made good at noon', () => {
  assert.deepEqual(settleMorning(), [['winner', 'tiktok'], ['winner', 'facebook'], ['podium', 'facebook']])
})

// Facebook takes a post two days ahead. Handed over at 11:05 PM, the noon copy would be a second winner post.
test('the noon backup is not written on the night itself', () => {
  const { posts, skipped } = plan({ authoredAt: '2026-09-08T21:05:00Z' })
  assert.deepEqual(posts.filter((p) => p.platform === 'facebook' && ['winner', 'podium'].includes(p.kind)), [])
  assert.ok(skipped.some((s) => /winner is authored within/.test(s.reason)))
})

test('the day after the round opens with its best player', () => {
  const { posts } = plan({ authoredAt: '2026-09-08T21:05:00Z' })
  assert.equal(posts.find((p) => p.id === 'gw04-d5-1200-fb-feed').kind, 'playerOfRound')
})

test('a day wears one calendar role even when it holds two', () => {
  assert.equal(primaryRole({ roles: ['deadline', 'match'] }), 'deadlineDay')
  assert.equal(primaryRole({ roles: ['match'] }), 'matchDay')
  assert.equal(primaryRole({ roles: ['settle'] }), 'settleDay')
  assert.equal(primaryRole({ roles: ['buildUp'] }), 'buildUp')
  assert.equal(primaryRole({ roles: ['middle'] }), 'middle')
  assert.equal(primaryRole({ roles: ['off'] }), 'offDay')
})

test('the whole plan is a manifest the validator accepts once media is stamped', () => {
  const { posts } = plan()
  const manifest = buildManifest({ gameweek: 4, authoredAt: AUTHORED, posts })
  const findings = validateManifest(manifest).filter((f) => f.ruleId !== 'missing-media')
  assert.deepEqual(findings, [], JSON.stringify(findings, null, 2))
})

// missing-media is the ONE finding a pre-render manifest may legitimately carry, because
// checkMedia returns early on a null media. Anything else means the author produced something
// render-manifest.mjs cannot fix.
test('the only finding before rendering is the missing media', () => {
  const { posts } = plan()
  const manifest = buildManifest({ gameweek: 4, authoredAt: AUTHORED, posts })
  const ids = new Set(validateManifest(manifest).map((f) => f.ruleId))
  assert.deepEqual([...ids], ['missing-media'])
})

// The link still rides the build-up and still appears exactly once. What moved is WHERE: owner
// call, 2026-09-04, the build-up goes out on the deadline day at 13:00 rather than three days
// earlier on a day of its own. That empty day is kept on purpose — see calendar.json `_buildUp`.
test('one link in the whole gameweek, on the build-up post, on Facebook only', () => {
  const { posts } = plan()
  const linked = posts.filter((p) => p.link)
  assert.equal(linked.length, 1)
  assert.equal(linked[0].platform, 'facebook')
  assert.equal(linked[0].kind, 'buildUp')
  assert.match(linked[0].id, /-1300-fb-feed$/)
})

// The whole reason the empty build-up day stays: a post id carries its day index, and mergePosts
// keys on that id. Renumbering the days would mint a duplicate of every post in the week.
test('moving the build-up did not renumber the days', () => {
  const { posts } = plan()
  assert.ok(posts.some((p) => p.id === 'gw04-d3-1200-fb-feed'), 'the deadline day is still d3')
})

test('a post id names its gameweek, day, slot and destination', () => {
  const { posts } = plan()
  assert.ok(posts.some((p) => p.id === 'gw04-d3-1200-fb-feed'))
  assert.ok(posts.every((p) => /^gw04-(d\d+|o\d{4})-\d{4}-(fb-feed|fb-story|tiktok)$/.test(p.id)))
})

test('every post id is unique, which the validator would otherwise reject', () => {
  const { posts } = plan()
  assert.equal(new Set(posts.map((p) => p.id)).size, posts.length)
})

// The two feed platforms still share one image, so the renderer draws it once. TikTok no longer
// does: it is a vertical surface and takes the 1080×1920 story card, which is a different source
// and therefore a second render job. Sharing was never the goal — not rendering the same picture
// twice was, and that still holds per shape.
test('the feed platforms share one image while tiktok takes its own vertical', () => {
  const { posts } = plan()
  const slot = posts.filter((p) => p.id.includes('-d3-1200-'))
  assert.deepEqual(slot.map((p) => p.strategy).sort(), ['fb-scheduled', 'tiktok-draft'])

  const feed = slot.filter((p) => p.platform !== 'tiktok')
  assert.equal(new Set(feed.map((p) => JSON.stringify(p.source))).size, 1)

  const tiktok = slot.find((p) => p.platform === 'tiktok')
  assert.match(tiktok.source.card, /_1080_1920/)
  assert.notEqual(JSON.stringify(tiktok.source), JSON.stringify(feed[0].source))
})

// The runbook's own loop: schedule everything that needs no scores, then come back for the rest.
test('a results card for a day that has not been played is skipped, with the reason', () => {
  const { posts, skipped } = plan()
  assert.equal(posts.some((p) => p.id.includes('-results-')), false)
  assert.ok(skipped.some((s) => /not finished/.test(s.reason)))
})

// The results post is ANCHORED, not slotted: it is timed by the football finishing, so its instant
// is `authoredAt + leadMinutes` and lands wherever that lands. 19:17Z + 20m is 22:37 Cairo, which
// is deliberately NOT one of the six calendar slots — that is the whole point of the change.
const playedDay3 = (authoredAt, data = DATA) => {
  const played = GW4.map((f) =>
    f.kickoffAt.startsWith('2026-09-07') ? { ...f, status: 'FINISHED', homeScore: 2, awayScore: 1 } : f,
  )
  const window = contentWindow({ gameweek: 4, fixtures: played, previousFixtures: GW3_TAIL })
  return planPosts({ window, data, authoredAt })
}

test('once the scores are in, the same run authors the results card', () => {
  const { posts } = playedDay3('2026-09-07T19:17:00Z')
  const results = posts.find((p) => p.id === 'gw04-d3-results-fb-feed')
  assert.ok(results, 'the results post should exist once every fixture that day reads FINISHED')
  assert.equal(results.publishAt, '2026-09-07T19:37:00Z')
  assert.equal(results.anchor, 'fixturesFinished')
})

// Each match gets its own result card at the whistle (live/watch.mjs). Owner call, 2026-12-26: a day with
// more than one match still ends with one card of all its results. A day with a single match does not,
// because that card would show the same score twice.
test('a day with several matches ends with one results card even when each has its own', () => {
  const { posts } = playedDay3('2026-09-07T19:17:00Z', { ...DATA, postedResults: ['AHL-ZAM', 'PYR-ENP'] })
  assert.ok(posts.some((p) => p.id === 'gw04-d3-results-fb-feed'))
})

const singleMatchDay3 = (postedResults) => {
  const played = GW4.filter((f) => f.home !== 'PYR' || !f.kickoffAt.startsWith('2026-09-07')).map((f) =>
    f.kickoffAt.startsWith('2026-09-07') ? { ...f, status: 'FINISHED', homeScore: 2, awayScore: 1 } : f,
  )
  const window = contentWindow({ gameweek: 4, fixtures: played, previousFixtures: GW3_TAIL })
  return planPosts({ window, data: { ...DATA, postedResults }, authoredAt: '2026-09-07T19:17:00Z' })
}

test('a day with one match does not repeat its own result card on Facebook', () => {
  const { posts, skipped } = singleMatchDay3(['AHL-ZAM'])
  assert.equal(posts.some((p) => p.id === 'gw04-d3-results-fb-feed'), false)
  assert.ok(posts.some((p) => p.id === 'gw04-d3-results-tiktok'), 'TikTok gets no live cards, so it keeps this one')
  assert.match(skipped.find((x) => x.id === 'gw04-d3-results-fb-feed').reason, /own card/)
})

test('a day with one match whose own card is missing keeps the evening results post', () => {
  const { posts } = singleMatchDay3([])
  assert.ok(posts.some((p) => p.id === 'gw04-d3-results-fb-feed'))
})

// The rule changed two days after the round it was noticed on: that night must not be posted now.
test('a results card is never authored for a match day that is long over', () => {
  const { posts } = playedDay3('2026-09-09T08:00:00Z', { ...DATA, postedResults: ['AHL-ZAM', 'PYR-ENP'] })
  assert.equal(posts.some((p) => p.id.startsWith('gw04-d3-results')), false)
})

test('an anchored post is off-slot and still validates', () => {
  const { posts } = playedDay3('2026-09-07T19:17:00Z')
  const authoredAt = '2026-09-07T19:17:00Z'
  const manifest = buildManifest({ gameweek: 4, posts, authoredAt })
  const results = posts.find((p) => p.id === 'gw04-d3-results-fb-feed')
  // 22:37 Cairo is not in SLOTS_CAIRO — the old `not-a-slot` rule would have rejected this.
  assert.equal(results.slotCairo, '2026-09-07 22:37 Africa/Cairo')
  const problems = validateManifest(manifest).filter((e) => e.ruleId === 'not-a-slot')
  assert.deepEqual(problems, [])
})

// The id is mergePosts' key. If it carried the instant it would differ on every pass and the same
// results card would be authored again and again instead of recognising itself.
test('re-authoring an anchored post does not mint a duplicate', () => {
  const first = playedDay3('2026-09-07T19:17:00Z').posts
  const second = playedDay3('2026-09-07T20:41:00Z').posts
  const { posts: merged, added } = mergePosts({ existing: first, fresh: second })
  const ids = merged.filter((p) => p.id.includes('-results-')).map((p) => p.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(added.some((id) => id.includes('-results-')), false, 'the second pass re-added it')
  // The first pass's instant is the one that survives, so the post does not drift later each pass.
  assert.equal(merged.find((p) => p.id === 'gw04-d3-results-fb-feed').publishAt, '2026-09-07T19:37:00Z')
})

// Without this, the first pass after a pipeline outage publishes every day it missed at once.
test('a day that finished long ago is dropped rather than posted late', () => {
  const { posts, skipped } = playedDay3('2026-09-09T12:00:00Z')
  assert.equal(posts.some((p) => p.id === 'gw04-d3-results-fb-feed'), false)
  assert.ok(skipped.some((s) => /too late .* over the 7h limit/.test(s.reason)), JSON.stringify(skipped))
})

test('a slot that has already gone is skipped rather than made invalid', () => {
  const { posts, skipped } = plan({ authoredAt: '2026-09-08T06:00:00Z' })
  assert.ok(posts.every((p) => p.publishAt > '2026-09-08T06:00:00Z'))
  assert.ok(skipped.some((s) => /has already passed/.test(s.reason)))
})

test('a card whose data has not arrived is skipped by name, not crashed on', () => {
  const { skipped } = plan({ data: { ...DATA, topPlayers: null } })
  assert.ok(skipped.some((s) => /gameweek points/.test(s.reason)), JSON.stringify(skipped))
})

test('the deadline post carries a tighter lateness budget than the six-hour default', () => {
  // Selected by card, not by slot tag: since the day starts at noon the deadline post shares
  // 14:00 with the league table, and an id-suffix match would silently grab the wrong one.
  const deadline = plan().posts.find((p) => p.kind === 'deadline' && p.platform === 'facebook')
  assert.equal(deadline.maxLatenessMinutes, 60)
})

// Reversed 2026-09-02: the settle-day posts are templated, so a settled round authors unattended.
test('the settle-day posts arrive captioned, so nothing blocks a settled round', () => {
  const { posts } = plan({ authoredAt: SETTLE_MORNING })
  const podium = posts.find((p) => p.kind === 'podium')
  assert.match(podium.caption, /\S/)
  assert.equal('captionBrief' in podium, false)
  assert.deepEqual(missingCaptions(posts), [])
})

test('posts are ordered by when they publish', () => {
  const times = plan().posts.map((p) => p.publishAt)
  assert.deepEqual(times, [...times].sort())
})

/* ─────────────────────────── human captions ─────────────────────────── */

// No post needs a human any more, but --captions is still how one overrides a generated caption
// for a week that deserves better words. It is linted exactly the same either way.
test('a supplied caption overrides the generated one and is linted like any other', () => {
  const { posts } = plan()
  const id = posts.find((p) => p.platform === 'facebook').id
  const merged = applyHumanCaptions({ posts, captions: { [id]: 'مبروك يا كابتن 🏆' } })

  const post = merged.posts.find((p) => p.id === id)
  assert.equal(post.caption, 'مبروك يا كابتن 🏆')
  assert.equal('captionBrief' in post, false)
  assert.deepEqual(merged.findings, [])
})

test('a supplied caption that breaks the rules is reported, not accepted', () => {
  const { posts } = plan()
  const id = posts.find((p) => p.platform === 'facebook').id
  const { findings } = applyHumanCaptions({ posts, captions: { [id]: 'شوف الترتيب 👇' } })
  assert.ok(findings.some((f) => f.ruleId === 'pointer-emoji'))
})

test('a caption for a post that does not exist is a typo worth reporting', () => {
  const { posts } = plan()
  const { findings } = applyHumanCaptions({ posts, captions: { 'gw04-d9-1200-fb-feed': 'x 🏆' } })
  assert.ok(findings.some((f) => f.ruleId === 'unknown-post'))
})

/* ─────────────────────────── merging a re-run ─────────────────────────── */

const stamped = (post) => ({ ...post, media: { file: 'x.jpg', sha256: 'a'.repeat(64) }, caption: 'مكتوبة 🏆' })

test('re-authoring keeps what is already rendered and captioned', () => {
  const { posts } = plan()
  const existing = [stamped(posts[0])]
  const merged = mergePosts({ existing, fresh: posts })

  assert.equal(merged.posts.find((p) => p.id === posts[0].id).media.file, 'x.jpg')
  assert.equal(merged.posts.find((p) => p.id === posts[0].id).caption, 'مكتوبة 🏆')
  assert.equal(merged.posts.length, posts.length)
  assert.equal(merged.added.length, posts.length - 1)
})

test('a post whose slot has since passed is kept, because it may already have published', () => {
  const { posts } = plan()
  const merged = mergePosts({ existing: [stamped(posts[0])], fresh: posts.slice(1) })
  assert.ok(merged.posts.some((p) => p.id === posts[0].id))
})

// The 2026-08-26 failure: a deadline moved an hour and two already-queued posts stayed wrong.
test('a post whose data changed under it is reported rather than silently kept', () => {
  const { posts } = plan()
  const stale = { ...posts[0], source: { ...posts[0].source, texts: { 0: 'قديم' } } }
  const merged = mergePosts({ existing: [stale], fresh: posts })

  assert.deepEqual(merged.drifted, [posts[0].id])
  assert.equal(merged.posts.find((p) => p.id === posts[0].id).source.texts[0], 'قديم')
})

test('--refresh replaces a drifted post so it renders again', () => {
  const { posts } = plan()
  const stale = { ...posts[0], source: { ...posts[0].source, texts: { 0: 'قديم' } } }
  const merged = mergePosts({ existing: [stale], fresh: posts, refresh: true })
  assert.deepEqual(merged.posts.find((p) => p.id === posts[0].id).source, posts[0].source)
})

test('key order alone is not a change, so a re-run is not a churn of false drift', () => {
  const { posts } = plan()
  const reordered = {
    ...posts[0],
    source: Object.fromEntries(Object.entries(posts[0].source).reverse()),
  }
  assert.deepEqual(mergePosts({ existing: [reordered], fresh: posts }).drifted, [])
})

// STORY_BUILDERS is keyed on the FINAL kind, so on a round's last matchday it looked up
// `resultsFinal` — an entry that did not exist — and `build` came back undefined. The post then
// silently fell back to the 1080x1350 feed card. Nothing caught it: `tiktok-draft` carries
// `aspect: null` in manifest-schema.mjs, so the vertical guard never ran. `matchdayFinal` had an
// entry and `resultsFinal` did not, which is why only the results half was ever wrong.
test('the results card on a round’s last matchday is still vertical on tiktok', () => {
  const played = GW4.map((f) => ({ ...f, status: 'FINISHED', homeScore: 2, awayScore: 1 }))
  const window = contentWindow({ gameweek: 4, fixtures: played, previousFixtures: GW3_TAIL })
  const { posts } = planPosts({ window, data: DATA, authoredAt: '2026-09-08T19:17:00Z' })

  const tiktok = posts.find((p) => p.id === 'gw04-d4-results-tiktok')
  assert.ok(tiktok, 'the final matchday results post should exist')
  assert.equal(tiktok.kind, 'resultsFinal')
  assert.match(tiktok.source.card, /_1080_1920/)

  const feed = posts.find((p) => p.id === 'gw04-d4-results-fb-feed')
  assert.notEqual(JSON.stringify(tiktok.source), JSON.stringify(feed.source))
})

// 2026-09-04: moving the build-up to the deadline day broke authoring for two days' worth of runs.
// `mergePosts` KEEPS an existing post that has no fresh twin — deliberately, since its slot may
// simply have passed and it may already be published. But a retired post keeps everything it
// carried, and the build-up carries the gameweek's one link. So the old post and the new one each
// held a link, `validateManifest` refused the result with `too-many-links`, and every scheduled
// Author run failed at the last step having authored nothing.
//
// Retiring a slotted post therefore is not a calendar edit alone: its existing posts have to go
// too, or the manifest carries them forever.
test('a retired post is kept by the merge, which is why a moved link post must be deleted', () => {
  const linked = (id, publishAt) => ({
    id,
    publishAt,
    slotCairo: '2026-09-04 20:00 Africa/Cairo',
    platform: 'facebook',
    strategy: 'fb-scheduled',
    kind: 'buildUp',
    source: { card: 'D_STAT', texts: {}, assets: {} },
    caption: 'x',
    link: 'https://fantasyeg.com/',
    media: null,
  })

  const existing = [linked('gw04-d1-2000-fb-feed', '2026-09-04T17:00:00Z')]
  const fresh = [linked('gw04-d3-1300-fb-feed', '2026-09-07T10:00:00Z')]
  const { posts } = mergePosts({ existing, fresh })

  assert.equal(posts.length, 2, 'the retired post survives the merge')
  assert.equal(posts.filter((p) => p.link).length, 2, 'and so does its link — which is the bug')

  const manifest = buildManifest({ gameweek: 4, authoredAt: '2026-09-04T00:00:00Z', posts })
  assert.ok(
    validateManifest(manifest).some((f) => f.ruleId === 'too-many-links'),
    'the validator is what caught it, and it must keep catching it',
  )
})

// Instagram was retired on 2026-12-15: Facebook is the page's home, and the routine that fired
// ig-* posts is gone. A calendar entry naming instagram again must not quietly resurrect it.
test('no post is authored for instagram', () => {
  const { posts } = plan()
  assert.equal(posts.filter((p) => p.platform === 'instagram' || p.strategy?.startsWith('ig-')).length, 0)
})

// 2026-12-16: matchday and results moved to the approved v2 design (build/cards-v2). The feed
// post carries data for the v2 renderer; TikTok keeps its own vertical card, untouched.
test('matchday and results feed posts render with the v2 engine', () => {
  const { posts } = plan()
  const feed = posts.filter((p) => p.platform === 'facebook' && ['matchday', 'matchdayFinal', 'results', 'resultsFinal'].includes(p.kind))
  assert.ok(feed.length > 0, 'the plan has matchday or results posts')
  for (const p of feed) {
    assert.equal(p.source.engine, 'v2', p.id)
    assert.match(p.source.card, /^V2_(MATCHDAY|RESULTS)$/, p.id)
  }
  const tiktok = posts.filter((p) => p.platform === 'tiktok' && p.kind.startsWith('matchday'))
  for (const p of tiktok) assert.notEqual(p.source.engine, 'v2', p.id)
})

// ── off days ──────────────────────────────────────────────────────────────────
// A day between rounds carries its own slate. Each slot rotates through a list of kinds by the
// day's place in the gap, so four quiet days in a row do not repeat one card four times, and
// falls through to the next kind when the first cannot be drawn today.

const LONG_GAP = contentWindow({
  gameweek: 4,
  fixtures: GW4,
  previousFixtures: [fx('AHL', 'ZAM', '2026-08-28T17:00:00.000Z')],
})
const offPlan = (offDay, data = DATA) =>
  planPosts({ window: LONG_GAP, data, authoredAt: '2026-08-20T09:00:00Z', calendar: { link: 'https://fantasyeg.com/', days: { offDay } } })
const offKinds = (posts, slot) => posts.filter((p) => p.id.endsWith(`-${slot}-fb-feed`)).map((p) => [p.id.split('-')[1], p.kind])

test('an off-day post is named by its date, never by a day index', () => {
  const { posts } = offPlan([{ slot: '20:00', kinds: [{ kind: 'question', card: 'question' }], platforms: ['facebook'] }])
  assert.equal(posts[0].id, 'gw04-o0830-2000-fb-feed')
})

test('an off-day slot rotates through its kinds by the day’s place in the gap', () => {
  const { posts } = offPlan([
    {
      slot: '20:00',
      kinds: [
        { kind: 'question', card: 'question' },
        { kind: 'leagueTable', card: 'leagueTable' },
      ],
      platforms: ['facebook'],
    },
  ])
  assert.deepEqual(offKinds(posts, '2000').slice(0, 3), [
    ['o0830', 'question'],
    ['o0831', 'leagueTable'],
    ['o0901', 'question'],
  ])
})

test('a kind that cannot be drawn today falls through to the next one', () => {
  const { posts } = offPlan([
    {
      slot: '12:00',
      kinds: [
        { kind: 'priceChanges', card: 'priceChanges' },
        { kind: 'leagueTable', card: 'leagueTable' },
      ],
      platforms: ['facebook'],
    },
  ])
  assert.deepEqual(offKinds(posts, '1200').slice(0, 2), [
    ['o0830', 'leagueTable'],
    ['o0831', 'leagueTable'],
  ])
})

test('when no kind can be drawn the slot is skipped with every reason', () => {
  const { posts, skipped } = offPlan([{ slot: '12:00', kinds: [{ kind: 'priceChanges', card: 'priceChanges' }], platforms: ['facebook'] }])
  assert.equal(posts.length, 0)
  assert.match(skipped.find((s) => s.id === 'gw04-o0830-1200').reason, /priceChanges/)
})

test('a once-per-gap slot runs on the first off day only', () => {
  const { posts } = offPlan([
    { slot: '22:30', kinds: [{ kind: 'leagueTable', card: 'leagueTable' }], oncePerGap: true, platforms: ['facebook'] },
  ])
  assert.deepEqual(posts.map((p) => p.id), ['gw04-o0830-2230-fb-feed'])
})

test('the shipped off-day slate holds eight Facebook slots', () => {
  const slots = CALENDAR.days.offDay.map((e) => e.slot)
  assert.deepEqual(slots, ['12:00', '13:00', '14:00', '16:00', '18:00', '20:00', '21:00', '22:30'])
  assert.ok(CALENDAR.days.offDay.every((e) => e.platforms.join() === 'facebook'))
})

test('a once kind runs in the first pass through its list and never comes round again', () => {
  const { posts } = offPlan([
    {
      slot: '21:00',
      kinds: [
        { kind: 'question', card: 'question' },
        { kind: 'leagueTable', card: 'leagueTable', once: true },
      ],
      platforms: ['facebook'],
    },
  ])
  assert.deepEqual(offKinds(posts, '2100').slice(0, 4), [
    ['o0830', 'question'],
    ['o0831', 'leagueTable'],
    ['o0901', 'question'],
    ['o0902', 'question'],
  ])
})

test('the shipped slate authors the first quiet day’s five captioned posts', () => {
  const window = contentWindow({
    gameweek: 12,
    fixtures: [fx('AHL', 'ZAM', '2026-12-22T15:00:00.000Z')],
    previousFixtures: [fx('AHL', 'ZAM', '2026-12-15T15:00:00.000Z', { status: 'FINISHED', homeScore: 1, awayScore: 0 })],
  })
  const P = (id, over = {}) => ({ id, name: `لاعب ${id}`, club: 'AHL', clubShort: 'الأهلي', pos: ['GK', 'DEF', 'MID', 'FWD'][id % 4], price: 6, form: 3 + (id % 5), total: 40 + id, sel: id % 12, newsStatus: id === 3 ? 'INJURED' : 'AVAILABLE', photoUrl: null, ...over })
  const players = Array.from({ length: 40 }, (_, i) => P(i + 1, i % 2 ? { club: 'ZAM', clubShort: 'الزمالك' } : {}))
  const data = {
    ...DATA,
    fixtures: window.days.flatMap((d) => d.fixtures).map((f) => ({ ...f, difficultyHome: 3, difficultyAway: 2 })),
    previousFixtures: [fx('AHL', 'ZAM', '2026-12-15T15:00:00.000Z', { status: 'FINISHED', homeScore: 1, awayScore: 0 })],
    players,
    seasonStats: players.map((p) => ({ playerId: p.id, name: p.name, club: p.club, pos: p.pos, points: p.total, goals: p.id % 4, assists: p.id % 3, cleanSheets: p.id % 2 })),
    standings: [
      { club: 'AHL', clubShort: 'الأهلي', gf: 20, ga: 6, pts: 24, p: 11 },
      { club: 'ZAM', clubShort: 'الزمالك', gf: 18, ga: 5, pts: 25, p: 11 },
    ],
    priceChangesToday: [{ ...players[0], change: 0.1 }],
    leaderboard: [{ rank: 1, name: 'مدير', teamName: 'فريق', totalPts: 600, movement: 0 }],
  }
  const { posts, skipped } = planPosts({ window, data, authoredAt: '2026-12-17T08:00:00Z' })
  const day = posts.filter((p) => p.id.startsWith('gw12-o1217-'))
  assert.deepEqual(day.map((p) => p.slotCairo.slice(11, 16)), ['12:00', '16:00', '18:00', '21:00', '22:30'], JSON.stringify(skipped))
  assert.ok(day.every((p) => typeof p.caption === 'string' && p.platform === 'facebook'))
  const manifest = buildManifest({ gameweek: 12, authoredAt: '2026-12-17T08:00:00Z', posts })
  const findings = validateManifest(manifest).filter((f) => f.ruleId !== 'missing-media')
  assert.deepEqual(findings, [])
})

test('the quiz and its answer open in the same authoring pass', () => {
  const quiz = CALENDAR.days.offDay.find((e) => e.slot === '18:00')
  const answer = CALENDAR.days.offDay.find((e) => e.slot === '22:30')
  assert.equal(answer.freshWithinHours - quiz.freshWithinHours, 4.5)
})

// Owner call, 2026-12-16: "i dont want any repeats at all". Over a two-week break with the shipped
// calendar, no card may be drawn twice: a static card runs once, a paging card shows new content.
test('a two-week break never posts the same card twice', () => {
  const window = contentWindow({
    gameweek: 12,
    fixtures: [fx('AHL', 'ZAM', '2026-12-30T15:00:00.000Z')],
    previousFixtures: [fx('AHL', 'ZAM', '2026-12-15T15:00:00.000Z', { status: 'FINISHED', homeScore: 1, awayScore: 0 })],
  })
  const P = (id, over = {}) => ({ id, name: `لاعب ${id}`, club: id % 2 ? 'ZAM' : 'AHL', clubShort: id % 2 ? 'الزمالك' : 'الأهلي', pos: ['GK', 'DEF', 'MID', 'FWD'][id % 4], price: 6, form: 3 + (id % 5), total: 40 + id, sel: id % 12, newsStatus: id === 3 ? 'INJURED' : 'AVAILABLE', photoUrl: null, ...over })
  const players = Array.from({ length: 60 }, (_, i) => P(i + 1))
  const data = {
    ...DATA,
    fixtures: [{ ...fx('AHL', 'ZAM', '2026-12-30T15:00:00.000Z'), difficultyHome: 3, difficultyAway: 2 }],
    previousFixtures: [fx('AHL', 'ZAM', '2026-12-15T15:00:00.000Z', { status: 'FINISHED', homeScore: 1, awayScore: 0 })],
    players,
    seasonStats: players.map((p) => ({ playerId: p.id, name: p.name, club: p.club, pos: p.pos, points: p.total, goals: p.id % 4, assists: p.id % 3, cleanSheets: p.id % 2 })),
    standings: [
      { club: 'AHL', clubShort: 'الأهلي', gf: 20, ga: 6, pts: 24, p: 11 },
      { club: 'ZAM', clubShort: 'الزمالك', gf: 18, ga: 5, pts: 25, p: 11 },
    ],
    priceChangesToday: null,
    leaderboard: [{ rank: 1, name: 'مدير', teamName: 'فريق', totalPts: 600, movement: 0 }],
  }
  // Freshness is what spreads authoring over the break; lift it here to see the whole break at once.
  const calendar = { ...CALENDAR, days: { ...CALENDAR.days, offDay: CALENDAR.days.offDay.map(({ freshWithinHours, ...e }) => e) } }
  const { posts } = planPosts({ window, data, authoredAt: '2026-12-16T08:00:00Z', calendar })
  // The deadline eve (the round's middle day) belongs to the break as well.
  const eve = window.days.find((d) => d.roles.includes('middle'))
  // Facebook only: the same post going to TikTok as well is one post, not a repeat on the page.
  const off = posts.filter((p) => p.platform === 'facebook' && (/-o\d{4}-/.test(p.id) || p.id.startsWith(`gw12-d${eve.index}-`)))
  // Owner call 2026-12-17: no format twice in a break, so a long break thins out rather than repeats.
  // With no price moves and one fixture to predict, this break's once-only formats fill its first four days.
  assert.ok(new Set(off.map((p) => p.id.slice(5, 10))).size >= 4, 'the break opens with a full slate')
  const drawn = off.map((p) => JSON.stringify(p.source))
  const twice = drawn.filter((d, i) => drawn.indexOf(d) !== i)
  assert.deepEqual(twice, [], 'a card was drawn twice')
  // Owner call 2026-12-17: the quiz and its answer run once per break, and there is no poll.
  const once = ['injuries', 'mostSelected', 'difficulty', 'joinApp', 'leagueTable', 'leaderboard', 'roundNumbers', 'assistLeaders', 'goalLeaders', 'cleanSheetLeaders', 'question', 'quiz', 'quizAnswer', 'differentials', 'bestPicks', 'compare']
  assert.equal(off.filter((p) => p.kind === 'quiz').length, 1, 'the quiz runs once in the break')
  assert.equal(off.filter((p) => p.kind === 'poll').length, 0, 'the poll is dropped')
  for (const kind of once) assert.ok(off.filter((p) => p.kind === kind).length <= 1, `${kind} ran twice`)
})

test('the deadline eve has its own posts, continuing the break’s count', () => {
  const window = contentWindow({
    gameweek: 12,
    fixtures: [fx('AHL', 'ZAM', '2026-12-22T15:00:00.000Z')],
    previousFixtures: [fx('AHL', 'ZAM', '2026-12-15T15:00:00.000Z', { status: 'FINISHED', homeScore: 1, awayScore: 0 })],
  })
  const eve = window.days.find((d) => d.roles.includes('middle'))
  const lastOff = window.days.filter((d) => d.roles.includes('off')).at(-1)
  assert.equal(eve.offOrdinal, lastOff.offOrdinal + 1)
  const slots = CALENDAR.days.middle.map((e) => e.slot)
  // The quiz runs once per break, on its first day, never on the eve (owner call 2026-12-17).
  assert.deepEqual(slots, ['12:00', '13:00', '14:00', '16:00', '18:00', '20:00', '21:00'])
})

/* ── a new look replaces what is already queued ── */

// The deadline card says the same thing before and after a redesign. Compared on its data alone it was
// kept, and the old picture would have gone out beside the new ones (2026-12-27).
/* ── the approved week, day by day ── */

const kindsFor = (role, ordinal) =>
  CALENDAR.days[role].flatMap((e) => {
    const first = (e.kinds ?? [{ kind: e.kind }]).find((k) => (k.on || k.upTo ? k.on === ordinal || ordinal <= k.upTo : !k.once || ordinal === 1))
    return first ? [`${e.slot} ${first.kind}`] : []
  })

test('each quiet day of the break has the posts the owner approved for it', () => {
  assert.deepEqual(kindsFor('offDay', 1), ['12:00 priceDay', '16:00 bestPicks', '18:00 quiz', '21:00 joinApp', '22:30 quizAnswer'])
  assert.deepEqual(kindsFor('offDay', 2), ['12:00 clubScorers', '13:00 mostSelected', '14:00 assistLeaders', '16:00 difficulty', '18:00 clubScorers', '20:00 compare', '21:00 leaderboard'])
  assert.deepEqual(kindsFor('offDay', 3), ['12:00 predict', '13:00 differentials', '14:00 clubNext', '16:00 goldenMatch', '18:00 clubNext'])
})

test('a short break moves what it has no day for to the eve, and a long one never repeats it there', () => {
  assert.deepEqual(kindsFor('middle', 4), ['12:00 priceDay', '14:00 market', '20:00 question', '21:00 predict'])
  assert.deepEqual(kindsFor('middle', 2), ['12:00 priceDay', '13:00 differentials', '14:00 market', '16:00 goldenMatch', '18:00 compare', '20:00 question', '21:00 predict'])
  assert.deepEqual(kindsFor('middle', 1), ['12:00 priceDay', '13:00 differentials', '14:00 market', '16:00 goldenMatch', '18:00 bestPicks', '20:00 question', '21:00 predict'])
})

test('a round whose deadline is the day after its build-up still gets its golden match, captain and market', () => {
  const played = [fx('AHL', 'ZAM', '2027-01-28T18:00:00.000Z', { status: 'FINISHED', homeScore: 1, awayScore: 0 })]
  const slots = (first) => {
    const window = contentWindow({ gameweek: 16, fixtures: [fx('AHL', 'ZAM', first)], previousFixtures: played })
    const { posts, skipped } = planPosts({ window, data: { ...DATA, players: [] }, authoredAt: '2027-01-29T08:00:00Z' })
    return [...posts, ...skipped].filter((p) => p.id.startsWith('gw16-d1-')).map((p) => p.id.slice(8, 12)).sort()
  }
  assert.deepEqual(slots('2027-01-30T15:00:00.000Z'), ['1800', '2100', '2230'])
  assert.deepEqual(slots('2027-01-31T15:00:00.000Z'), [], 'the eve has them')
})

test('a post drawn in an older design counts as changed, even when it says the same', () => {
  const window = contentWindow({ gameweek: 13, fixtures: [fx('PYR', 'ZAM', '2026-12-27T18:00:00.000Z')], previousFixtures: [] })
  const { posts: fresh } = planPosts({ window, data: { fixtures: window.days.flatMap((d) => d.fixtures) }, authoredAt: '2026-12-27T09:00:00Z' })
  const deadline = fresh.find((p) => p.kind === 'deadline' && p.platform === 'facebook')
  const { design, ...old } = deadline.source
  assert.ok(design)
  const queued = { ...deadline, source: old, media: { sha256: 'old' } }
  const { posts, drifted } = mergePosts({ existing: [queued], fresh, refresh: true })
  assert.deepEqual(drifted, [deadline.id])
  assert.equal(posts.find((p) => p.id === deadline.id).media, null)
})
