import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_CHANGES, lookOnce, matchesLeft } from '../availability/run.mjs'

const NOW = Date.parse('2027-01-02T12:00:00Z')
const fx = (id, gw, home, away, kickoffAt, status = 'SCHEDULED') => ({ id, gw, home, away, kickoffAt, status })
const FIXTURES = [fx('z13', 13, 'PYR', 'ZAM', '2026-12-29T18:00:00Z', 'FINISHED'), fx('z14', 14, 'ZAM', 'WDY', '2027-01-04T18:00:00Z'), fx('z15', 15, 'ZED', 'ZAM', '2027-01-27T18:00:00Z')]
const player = (id, name, newsStatus = 'AVAILABLE', news = null) => ({ id, name, club: 'ZAM', sel: 10, newsStatus, news })
const story = (id, body) => ({ id, title: 'غيابات الزمالك', summary: '', body, tags: ['الزمالك'], publishedAt: '2027-01-02T10:00:00.000Z' })
const says = (playerId, seen, state = 'injured', over = {}) => ({ playerId, seen, state, injury: '', cause: 'none', matches: 0, isLong: false, official: false, ...over })

function desk({ players = [player(13, 'محمود الونش')], filgoal = [], yallakora = [], answers = {}, truth = () => true, mode = 'on', events = [], records = [], fixtures = FIXTURES } = {}) {
  const book = [...records]; const sent = []; const told = []; const read = []
  const site = (name, list) => ({ name, isNumbered: false, url: (id) => `https://${name}/${id}`, reader: { list: async () => (list.length ? list : [{ id: 1 }]), article: async (id) => list.find((a) => a.id === id) ?? { ...story(1, ''), title: 'x' } } })
  return {
    book, sent, told, read,
    deps: {
      mode, players, fixtures, clock: { now: () => NOW }, log: () => {}, notify: async (m) => told.push(m.text),
      sites: [site('FilGoal', filgoal), site('Yallakora', yallakora)],
      model: { read: async ({ article }) => { read.push(article.id); return { claims: answers[article.id] ?? [] } }, confirm: async (i) => ({ isTrue: truth(i), why: '' }) },
      app: { setNews: async (c) => sent.push(c) }, eventsOf: async () => events,
      book: { read: () => book, append: (r) => book.push(r), save: async () => {} },
    },
  }
}
const BOTH = { filgoal: [story(5, 'إصابة محمود الونش')], yallakora: [story(9, 'الونش مصاب')], answers: { 5: [says(13, 'محمود الونش')], 9: [says(13, 'الونش')] } }

test('two sites that agree change the app once, with both pages, and the owner is told', async () => {
  const d = desk(BOTH)
  await lookOnce(d.deps)
  assert.deepEqual(d.sent, [{ playerId: 13, newsStatus: 'INJURED', news: 'مصاب، ومش هيلحق الماتش الجاي.', sources: ['https://FilGoal/5', 'https://Yallakora/9'] }])
  assert.match(d.told[0], /Player news set in the app/)
  const next = desk({ ...BOTH, records: d.book, players: [player(13, 'محمود الونش', 'INJURED', 'مصاب، ومش هيلحق الماتش الجاي.')] })
  await lookOnce(next.deps)
  assert.deepEqual([next.sent.length, next.told.length, next.read.length], [0, 0, 0], 'nothing is read, set or told twice')
})

test('a trial changes nothing, says so once, and does not count when it is switched on', async () => {
  const d = desk({ ...BOTH, mode: 'dry' })
  await lookOnce(d.deps); await lookOnce(d.deps)
  assert.deepEqual([d.sent.length, d.told.length], [0, 1])
  assert.match(d.told[0], /TRIAL/)
  const on = desk({ ...BOTH, records: d.book })
  await lookOnce(on.deps)
  assert.equal(on.sent.length, 1)
})

test('a second reading that says no stops it, and is not asked again', async () => {
  let asked = 0
  const d = desk({ ...BOTH, truth: () => { asked += 1; return false } })
  await lookOnce(d.deps); await lookOnce(d.deps)
  assert.deepEqual([d.sent.length, asked], [0, 1])
})

test('sites that disagree are told to the owner once', async () => {
  const d = desk({ ...BOTH, yallakora: [story(9, 'عودة الونش')], answers: { ...BOTH.answers, 9: [says(13, 'الونش', 'back')] } })
  await lookOnce(d.deps); await lookOnce(d.deps)
  assert.deepEqual([d.sent.length, d.told.length], [0, 1])
  assert.match(d.told[0], /disagree/)
})

test('a ban a person typed ends after its matches, whoever typed it', async () => {
  assert.deepEqual(['موقوف ماتش واحد بعد الطرد.', 'موقوف 3 ماتشات.', 'موقوف 3 ماتشات، وده التاني فيهم.', 'مصاب.'].map(matchesLeft), [1, 3, 2, null])
  const banned = [player(260, 'شيكو بانزا', 'SUSPENDED', 'موقوف ماتش واحد بسبب الإنذار التالت.')]
  const before = desk({ players: banned })
  await lookOnce(before.deps)
  assert.deepEqual([before.sent.length, before.book.find((r) => r.type === 'ban').until], [0, 'z14'])
  const after = desk({ players: banned, records: before.book, fixtures: FIXTURES.map((f) => (f.id === 'z14' ? { ...f, status: 'FINISHED' } : f)) })
  await lookOnce(after.deps)
  assert.deepEqual(after.sent.map((s) => [s.playerId, s.newsStatus]), [[260, 'AVAILABLE']])
})

test('an injured man who has played since is available again', async () => {
  const hurt = [player(7, 'أحمد فتوح', 'INJURED', 'مصاب.')]
  const since = (iso) => [{ type: 'injury', playerId: 7, news: 'مصاب.', since: iso }]
  const played = desk({ players: hurt, events: [{ id: 7, minutes: 20 }], records: since('2026-12-20T00:00:00Z') })
  await lookOnce(played.deps)
  assert.equal(played.sent[0]?.newsStatus, 'AVAILABLE')
  const earlier = desk({ players: hurt, events: [{ id: 7, minutes: 20 }], records: since('2027-01-01T00:00:00Z') })
  await lookOnce(earlier.deps)
  assert.equal(earlier.sent.length, 0, 'that match was before he was hurt')
})

test('more changes than a round can hold are a misread page: none is sent', async () => {
  const names = Array.from({ length: MAX_CHANGES + 1 }, (_, i) => `لاعبرقم${String.fromCharCode(0x0628 + i)}`)
  const players = names.map((n, i) => player(100 + i, n))
  const all = names.map((n, i) => says(100 + i, n))
  const d = desk({ players, filgoal: [story(5, `إصابة ${names.join(' ')}`)], yallakora: [story(9, `إصابة ${names.join(' ')}`)], answers: { 5: all, 9: all } })
  await lookOnce(d.deps)
  assert.equal(d.sent.length, 0)
  assert.match(d.told[0], /misread/)
})

test('one site down, or a story the model did not answer, costs only itself', async () => {
  const d = desk(BOTH)
  d.deps.sites[0].reader.list = async () => { throw new Error('HTTP 503') }
  await lookOnce(d.deps)
  assert.deepEqual([d.sent.length, d.read], [0, [9]])
  const quiet = desk(BOTH)
  quiet.deps.model.read = async () => { throw new Error('quota') }
  await lookOnce(quiet.deps)
  assert.equal(quiet.book.filter((r) => r.type === 'read').length, 0, 'it is read again next time')
})
