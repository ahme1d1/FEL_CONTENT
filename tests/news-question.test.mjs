import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'
import { askOnce, questionProblems } from '../news/question.mjs'

const RULES = JSON.parse(readFileSync(new URL('../build/copy-rules.json', import.meta.url), 'utf8'))
const SUPER = { id: 544900, title: 'الأهلي يعتذر رسميا عن عدم المشاركة في السوبر المصري', summary: 'أعلن النادي الأهلي اعتذاره', body: 'أرسل النادي خطابا إلى رابطة الأندية يعتذر فيه عن السوبر.', tags: ['الأهلي'] }
const GOOD = ['الأهلي اعتذر', 'عن السوبر']
const problems = (lines, article = SUPER, club = 'AHL') => questionProblems({ lines, club, article, rules: RULES }).join('; ')

test('a short true statement about the club passes', () => assert.equal(problems(GOOD), ''))

test('what would be false, a question or too long is caught', () => {
  assert.match(problems(['الأهلي هيلعب', 'السوبر']), /says no/)
  assert.match(problems(['الأهلي اعتذر', 'عن السوبر؟']), /plain statement/)
  assert.match(problems(['النادي اعتذر', 'عن السوبر']), /الأهلي is not in it/)
  assert.match(problems(['الأهلي اعتذر عن السوبر', 'المصري']), /letters/)
  assert.match(problems(['الأهلي اعتذر', 'عن 3 بطولات']), /number 3/)
  assert.match(problems(['الأهلي اعتذر عن']), /not two/)
})

const NOW = Date.parse('2026-12-28T14:00:00Z')
const news = (over = {}) => ({ id: 'news-544900-fb-feed', kind: 'news', state: 'published', club: 'AHL', story: 'news', title: SUPER.title, ts: new Date(NOW - 90 * 60_000).toISOString(), ...over })
function desk({ book = [news()], answer = { fits: true, why: '', lines: GOOD }, truth = { isTrue: true, why: '' }, fixtures = [], article = SUPER } = {}) {
  const sent = []; const calls = []; const asked = new Set(); const records = [...book]
  const deps = {
    rules: RULES, players: [], log: () => {}, notify: async () => {}, clock: { now: () => NOW },
    reader: { article: async (id) => ({ ...article, id }), list: async () => [{ id: 544999, title: 'خبر بعده' }, { id: 1, title: 'خبر قبله' }] },
    writer: { question: async (i) => { calls.push(i); return answer }, confirm: async (i) => { calls.push(i); return truth } },
    ledger: { read: () => records, append: (r) => { records.push(r); return r }, save: async () => {} },
    render: async (s) => { assert.match(renderCardHtml(s.card, s.data, { crest: (c) => c }), /مع/); return Buffer.from('jpg') },
    publish: async (p) => { sent.push(p); return { postId: '1', remoteId: '1' } },
  }
  return { sent, calls, records, deps, ask: () => askOnce({ asked, fixtures, deps }) }
}

test('a story on the page for an hour becomes the day’s one question', async () => {
  const d = desk()
  await d.ask(); await d.ask()
  assert.equal(d.sent.length, 1)
  assert.equal(d.sent[0].caption, 'الأهلي اعتذر عن السوبر 🔴\nقول رأيك في الكومنتات 👀')
  assert.equal(d.records.at(-1).kind, 'question')
  assert.deepEqual(d.calls.at(-1).later, ['خبر بعده'], 'the second model knows what came out since')
  const later = desk({ book: [...d.records, news({ id: 'news-5-fb-feed' })] })
  await later.ask()
  assert.equal(later.calls.length, 0, 'one a day, whoever is watching')
})

test('a fresh story, a quote, a smaller club and a post that failed are left alone', async () => {
  for (const over of [{ ts: new Date(NOW - 20 * 60_000).toISOString() }, { ts: new Date(NOW - 7 * 3_600_000).toISOString() }, { story: 'quote' }, { club: 'GHZ' }, { state: 'failed' }]) {
    const d = desk({ book: [news(over)] })
    await d.ask()
    assert.equal(d.calls.length, 0, JSON.stringify(over))
  }
})

test('nothing is asked while a match is on, or about to be', async () => {
  const on = (minutes) => desk({ fixtures: [{ kickoffAt: new Date(NOW + minutes * 60_000).toISOString(), status: 'SCHEDULED' }] })
  for (const [minutes, calls] of [[-30, 0], [45, 0], [180, 2]]) { const d = on(minutes); await d.ask(); assert.equal(d.calls.length, calls, `${minutes}`) }
})

test('a story nobody would argue about, a bad statement and one the article does not say are dropped, after one more try', async () => {
  for (const [over, calls] of [[{ answer: { fits: false, why: 'إصابة', lines: [] } }, 1], [{ answer: { fits: true, why: '', lines: ['كلام'] } }, 2], [{ truth: { isTrue: false, why: 'لسه' } }, 4]]) {
    const d = desk(over)
    await d.ask(); await d.ask()
    assert.deepEqual([d.sent.length, d.calls.length], [0, calls])
  }
})

test('a wrong word is put right once the writer is told about it', async () => {
  const d = desk()
  const verdicts = [{ isTrue: false, why: 'اعتذر مش رفض' }, { isTrue: true, why: '' }]
  d.deps.writer.confirm = async () => verdicts.shift()
  await d.ask()
  assert.equal(d.sent.length, 1)
  assert.match(d.calls.at(-1).problems.join(), /اعتذر مش رفض/)
})

test('what nobody should vote on never reaches a model', async () => {
  for (const title of ['الزمالك يعلن خضوع حسين لبيب لعملية جراحية', 'الأهلي ينعى والد لاعبه بعد وفاة مفاجئة', 'الزمالك يقرر التظلم ضد عقوبة معتمد جمال', 'مصدر من الأهلي يوضح أسباب الاعتذار', 'إصابة نجم الأهلي', 'الأهلي ينفي وجود مفاوضات مع التعاون السعودي']) {
    const d = desk({ article: { ...SUPER, title, summary: '' } })
    await d.ask()
    assert.deepEqual([d.sent.length, d.calls.length], [0, 0], title)
  }
})

test('a story its club has since answered is not asked about', async () => {
  const d = desk({ book: [news(), news({ id: 'news-544950-fb-feed', ts: new Date(NOW - 10 * 60_000).toISOString() })] })
  await d.ask()
  assert.equal(d.calls.length, 0)
})

test('a story turned down is remembered by the next watcher, and three a day is the end of it', async () => {
  const d = desk({ answer: { fits: false, why: 'ممل', lines: [] } })
  await d.ask()
  assert.equal(d.records.at(-1).state, 'skipped')
  const next = desk({ book: d.records })
  await next.ask()
  assert.equal(next.calls.length, 0)
  const spent = desk({ book: [news(), ...[1, 2, 3].map((i) => ({ id: `question-${i}-fb-feed`, kind: 'question', state: 'skipped', ts: new Date(NOW - 3_600_000).toISOString() }))] })
  await spent.ask()
  assert.equal(spent.calls.length, 0)
})
