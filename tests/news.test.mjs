import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArticle, parseList } from '../news/filgoal-news.mjs'
import { clubsOf, dailyMax, isOpen, looksOurs, newsId, refusal } from '../news/pick.mjs'
import { problemsWith } from '../news/check.mjs'
import { lookOnce } from '../news/run.mjs'
import { newsCard } from '../news/story.mjs'
import { geminiModels, geminiWriter } from '../news/writer.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'

const file = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
const RULES = JSON.parse(file('../build/copy-rules.json'))
const PLAYERS = [{ id: 4, name: 'إمام عاشور', club: 'AHL', photoUrl: 'https://x/players/4.jpg' }, { id: 313, name: 'محمد بسام', club: 'CRA', photoUrl: 'https://x/players/313.jpg' }]
const IMAM = parseArticle(file('./fixtures/news/article-544983.html'), 544983)
const OUT = Date.parse(IMAM.publishedAt)
const MIN = 60_000

/* ── reading ── */

test('the list gives each story its number and title', () => {
  const list = parseList(file('./fixtures/news/list.html'))
  assert.equal(list.length, 4)
  assert.ok(list.every((x) => x.id > 540000 && x.title.length > 10 && !/[<>]/.test(x.title)))
  assert.throws(() => parseList('<html></html>'), /layout/)
})

test('an article gives its facts and its tags, and stops before the links to other stories', () => {
  assert.equal(IMAM.title, 'الأهلي ينفي وجود مفاوضات مع التعاون السعودي لضم إمام عاشور')
  assert.equal(IMAM.publishedAt, '2026-12-26T21:07:00.000Z')
  assert.ok(IMAM.tags.includes('الأهلي'))
  assert.ok(!IMAM.body.includes('محمد بسام'))
  assert.throws(() => parseArticle('<html></html>', 1), /layout/)
})

/* ── picking ── */

// FilGoal puts its related links in the middle, and the list of absent players came after them (26 Dec 2026).
test('a story goes on after the box of related links, whose names are not its own', () => {
  const html = `<script type="application/ld+json">{"@type":"Article","headLine":"غيابات الزمالك","datePublished":"2026-12-26T20:47:00Z"}</script>
    <div class="details"><p>يستعد الزمالك.</p><div class="related right_border"><h6>أخبار متعلقة:</h6><a href="/articles/1/x"><span>إصابة أيمن شوكت</span></a></div>
    <p>أحمد فتوح للإصابة.</p><div class="tags"><a>الزمالك</a></div></div><div class="ntva_box">عبد المنعم</div>`
  assert.equal(parseArticle(html, 1).body, 'يستعد الزمالك. أحمد فتوح للإصابة.')
})

test('only a fresh story about one of our clubs is asked about', () => {
  assert.equal(refusal({ article: IMAM, now: OUT + 5 * MIN }), null)
  assert.match(refusal({ article: IMAM, now: OUT + 31 * MIN }), /31 minutes old/)
  assert.match(refusal({ article: { ...IMAM, tags: ['مانشستر سيتي'] }, now: OUT }), /no club of ours/)
  assert.deepEqual(clubsOf({ tags: ['الاتحاد السكندري', 'الأهلي', 'الدوري المصري'] }), ['ITT', 'AHL'])
})

// 26 Dec 2026: the first of these was out forty-four minutes before the club denied it.
test('what is repeated from another paper is not ours to post, and a man’s own words are', () => {
  const says = (title, summary = '') => looksOurs({ title, summary })
  assert.equal(says('الرياضية: الأهلي يوافق مبدئيا على إعارة إمام عاشور للتعاون'), false)
  assert.equal(says('العرب القطرية: الدوحة تستضيف السوبر المصري'), false)
  assert.equal(says('تطور في صفقة إمام عاشور', 'كشفت تقارير سعودية عن تطور جديد'), false)
  assert.equal(says('محمد بسام: جماهير الأهلي "حبايبي"'), true)
  assert.equal(says('كرة سلة - سيدات سبورتنج يفزن على الأهلي'), false)
  assert.equal(says('مباشر - الأهلي والاتحاد'), false)
})

test('the news is open from noon to midnight in Cairo, with fewer posts on a match day', () => {
  assert.deepEqual(['2026-12-27T09:59:00Z', '2026-12-27T10:00:00Z', '2026-12-27T21:59:00Z', '2026-12-27T22:01:00Z'].map((t) => isOpen(Date.parse(t))), [false, true, true, false])
  const now = Date.parse('2026-12-27T12:00:00Z')
  assert.equal(dailyMax({ fixtures: [{ kickoffAt: '2026-12-27T18:00:00Z', status: 'SCHEDULED' }], now }), 3)
  assert.equal(dailyMax({ fixtures: [{ kickoffAt: '2026-12-27T18:00:00Z', status: 'POSTPONED' }], now }), 6)
})

/* ── checking what was written ── */

const GOOD = { post: true, why: '', weight: 5, kind: 'news', club: 'AHL', person: 'إمام عاشور', role: '', lines: ['الأهلي بينفي *رسميا* أي مفاوضات', 'مع *التعاون السعودي*', 'لضم *إمام عاشور*'], caption: 'الأهلي بيرد على أخبار إمام عاشور ❌' }
const problems = (over = {}, article = IMAM) => problemsWith({ story: { ...GOOD, ...over }, article, players: PLAYERS, rules: RULES })

test('a true story in our own words passes', () => assert.deepEqual(problems(), []))

test('each thing that would make it false or not ours is caught', () => {
  const caught = [
    [{ club: 'ZAM' }, /ZAM is not a club/],
    [{ lines: ['الأهلي بيتفاوض مع التعاون', 'على رحيل *إمام عاشور*'] }, /says no and the card does not/],
    [{ lines: ['الأهلي بينفي بيع *إمام عاشور*', 'للتعاون مقابل 3 مليون'] }, /number 3/],
    [{ lines: ['الأهلي ينفي وجود مفاوضات مع', 'التعاون السعودي لضم *إمام*'] }, /copied word for word/],
    [{ person: 'أحمد زيزو' }, /not in the article/],
    [{ lines: ['الأهلي بينفي بيع إمام؟', 'مع *التعاون السعودي*'] }, /question/],
    [{ caption: 'خبر الأهلي، المصدر: في الجول ❌' }, /names the source/],
    [{ lines: ['سطر واحد بس مش كفاية'] }, /1 lines/],
    [{ caption: '' }, /one short line/],
    [{ caption: 'تصريحات مهمة لإمام عاشور ❌' }, /fit any story/],
    [{ lines: ['عاجل: الأهلي بينفي', 'رحيل *إمام عاشور*'] }, /«عاجل» is not in the article/],
  ]
  for (const [over, pattern] of caught) assert.match(problems(over).join(' | '), pattern)
})

// The first rehearsal wrote «رسميا» over a story that came from an unnamed source.
test('«official» is said only when the article says it', () => {
  const rumour = { ...IMAM, title: 'مصدر من الأهلي: العبودي ينضم كمحلل أداء', summary: '', body: '', tags: ['الأهلي'] }
  assert.match(problems({ person: '', lines: ['شادي العبودي بينضم *رسميا*', 'للجهاز الفني للأهلي'], caption: 'محلل أداء جديد في الأهلي 🦅' }, rumour).join(), /«رسمي» is not in the article/)
})

test('a story tagged only with our players is about their club', () => {
  assert.deepEqual(clubsOf({ tags: ['محمد بسام', 'مؤمن سليمان'] }, PLAYERS), ['CRA'])
  assert.deepEqual(clubsOf({ tags: ['محمد بسام'] }, [...PLAYERS, { name: 'محمد بسام', club: 'ZED' }]), [], 'two men of one name are nobody')
})

test('a quote must be what the man said', () => {
  const article = { ...IMAM, title: 'محمد بسام: جماهير الأهلي "حبايبي".. وحظي أني أتألق أمامه دائما', summary: '', body: '', tags: ['سيراميكا كليوباترا'] }
  const quote = { kind: 'quote', club: 'CRA', person: 'محمد بسام', role: 'حارس سيراميكا', caption: 'محمد بسام بيتكلم عن جماهير الأهلي 🗣️' }
  assert.deepEqual(problems({ ...quote, lines: ['«جماهير الأهلي *حبايبي*', 'وحظي أني أتألق أمامه دائما»'] }, article), [])
  assert.match(problems({ ...quote, lines: ['محمد بسام بيتكلم عن الجمهور', '«جماهير الأهلي حبايبي»'] }, article).join(), /the quote alone/)
  assert.match(problems({ ...quote, lines: ['«جماهير الأهلي أحسن جمهور', 'في مصر كلها وفي أفريقيا»'] }, article).join(), /not what was said/)
})

/* ── the card ── */

const ctx = { crest: (c) => `crest:${c}`, shirt: () => null, photo: (u) => u, cutout: (u) => `cut:${u}`, full: () => null, appShot: (n) => n }
const draw = (story) => { const c = newsCard({ story, players: PLAYERS }); return renderCardHtml(c.card, c.data, ctx) }

test('the card shows the man, or the badge when the story is the club’s, and never raw markup', () => {
  assert.match(draw(GOOD), /cut:https:\/\/x\/players\/4\.jpg/)
  assert.match(draw(GOOD), />إمام عاشور<\/span>/)
  assert.match(draw({ ...GOOD, person: '' }), /crest:AHL/)
  assert.ok(!draw({ ...GOOD, lines: ['<b>x</b> *<i>y</i>*', 'سطر تاني هنا'] }).includes('<b>'))
})

/* ── a look at the news ── */

function desk({ items = [{ id: 544983, title: IMAM.title, summary: IMAM.summary }], answers = [GOOD], now = OUT + 4 * MIN, book = [], article = IMAM, verdict = {} } = {}) {
  const sent = []; const asked = []; const logged = []
  const queue = [...answers]
  return {
    sent, asked, book, logged, seen: new Set(),
    deps: {
      players: PLAYERS, rules: RULES, log: (l) => logged.push(l), notify: async () => {}, clock: { now: () => now },
      reader: { list: async () => items, article: async (id) => ({ ...article, id }) },
      writer: { judge: async () => ({ post: true, why: '', weight: answers[0].weight, ...verdict }), write: async (input) => { asked.push(input); return queue.length > 1 ? queue.shift() : queue[0] } },
      ledger: { read: () => book, append: (r) => { book.push(r); return r }, save: async () => {} },
      render: async () => Buffer.from('jpg'), publish: async (p) => { sent.push(p); return { postId: '1', remoteId: '1' } },
    },
  }
}
const look = (d, fixtures = []) => lookOnce({ seen: d.seen, fixtures, deps: d.deps })

test('a story goes out once, however often it is looked at, and is asked about once', async () => {
  const d = desk()
  await look(d); await look(d)
  assert.deepEqual([d.sent.length, d.asked.length], [1, 1])
  assert.equal(d.sent[0].caption, GOOD.caption)
  const again = desk({ book: d.book })
  await look(again)
  assert.equal(again.sent.length + again.asked.length, 0, 'a new watcher knows it from the record')
})

test('a bad answer is written again knowing what was wrong, and dropped in the end, never posted', async () => {
  const bad = { ...GOOD, club: 'ZAM' }
  const fixed = desk({ answers: [bad, GOOD] })
  await look(fixed)
  assert.deepEqual([fixed.asked.length, fixed.sent.length], [2, 1])
  assert.match(fixed.asked[1].problems.join(), /ZAM is not a club/)
  const hopeless = desk({ answers: [bad] })
  await look(hopeless)
  assert.deepEqual([hopeless.asked.length, hopeless.sent.length], [3, 0])
})

test('old, small and over-the-limit stories stay off the page', async () => {
  const old = desk({ now: OUT + 40 * MIN })
  await look(old)
  assert.deepEqual([old.asked.length, old.sent.length], [0, 0])
  const small = desk({ answers: [{ ...GOOD, weight: 2 }] })
  await look(small)
  assert.equal(small.asked.length, 0, 'nothing is written about a small story')
  const dull = desk({ verdict: { post: false, why: 'ممل' } })
  await look(dull)
  assert.equal(dull.asked.length, 0)
  const full = desk({ book: Array.from({ length: 6 }, (_, i) => ({ id: newsId(i), kind: 'news', state: 'published', title: 'x', ts: new Date(OUT).toISOString() })) })
  await look(full)
  assert.deepEqual([full.asked.length, full.sent.length], [0, 0])
})

test('what went out today is told to the writer, so one story is not posted twice in other words', async () => {
  const d = desk({ book: [{ id: newsId(1), kind: 'news', state: 'published', title: 'الأهلي يعتذر عن السوبر', ts: new Date(OUT).toISOString() }] })
  await look(d)
  assert.deepEqual(d.asked[0].recent, ['الأهلي يعتذر عن السوبر'])
})

test('a man is on the page once a day, however many articles one interview becomes', async () => {
  const d = desk({ items: [{ id: 2, title: IMAM.title, summary: '' }, { id: 1, title: IMAM.title, summary: '' }] })
  await look(d)
  assert.equal(d.sent.length, 1)
})

test('one broken article does not cost the next one its post', async () => {
  const d = desk({ items: [{ id: 544983, title: IMAM.title, summary: '' }, { id: 1, title: 'خبر تالف عن الأهلي', summary: '' }] })
  const article = d.deps.reader.article
  d.deps.reader.article = async (id) => { if (id === 1) throw new Error('HTTP 500'); return article(id) }
  await look(d)
  assert.equal(d.sent.length, 1)
})

/* ── the writer ── */

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body })
const answer = (story) => reply(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(story) }] } }] })

test('the key goes in a header and never in the address, and a spent model gives way to the next', async () => {
  const calls = []
  const fetchFn = async (url, init) => { calls.push([url, init.headers['x-goog-api-key']]); return url.includes('/a:') ? reply(429, { error: { message: 'quota' } }) : answer(GOOD) }
  const logged = []
  const w = geminiWriter({ key: 'SECRET', fetchFn, writers: ['a', 'b'], log: (l) => logged.push(l) })
  const input = { article: IMAM, clubs: ['AHL'], recent: [] }
  assert.equal((await w.write(input)).model, 'b')
  await w.write(input)
  assert.deepEqual(calls.map(([u]) => u.match(/models\/(\w+):/)[1]), ['a', 'b', 'b'])
  assert.ok(calls.every(([u, k]) => !u.includes('SECRET') && k === 'SECRET'))
  assert.ok(!logged.join().includes('SECRET'))
  assert.throws(() => geminiWriter({ key: '' }), /GEMINI_API_KEY/)
})

test('a busy model is asked once more after a rest, before the next one is tried', async () => {
  const waits = []; const calls = []
  const fetchFn = async (url) => { calls.push(url.match(/models\/(\w+):/)[1]); return calls.length === 1 ? reply(503, { error: { message: 'high demand' } }) : answer(GOOD) }
  const w = geminiWriter({ key: 'K', fetchFn, writers: ['a', 'b'], sleep: async (ms) => waits.push(ms) })
  assert.equal((await w.write({ article: IMAM, clubs: [], recent: [] })).model, 'a')
  assert.deepEqual([calls, waits.length], [['a', 'a'], 1])
})

test('a job that asks many questions rests between them, and waits out the limit of a minute', async () => {
  const waits = []; let calls = 0
  const fetchFn = async () => { calls += 1; return calls === 1 ? reply(429, { error: { message: 'quota' } }) : answer({ ok: true }) }
  const firstOf = geminiModels({ key: 'K', fetchFn, paceMs: 5, sleep: async (ms) => waits.push(ms) })
  assert.equal((await firstOf(['a'], 's', {}, () => 'x')({})).ok, true)
  assert.deepEqual(waits, [5, 65_000])
})
