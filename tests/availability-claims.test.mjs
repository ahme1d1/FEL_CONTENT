import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkedClaims, isWorthReading } from '../availability/claims.mjs'
import { parseArticle, parseList } from '../availability/yallakora-news.mjs'

const PLAYERS = [
  { id: 13, name: 'محمود الونش', club: 'ZAM' }, { id: 957, name: 'أحمد فتوح', club: 'ZAM' }, { id: 18, name: 'أحمد شريف', club: 'ZAM' },
  { id: 904, name: 'محمد إبراهيم', club: 'ZAM' }, { id: 14, name: 'محمد شحاتة', club: 'ZAM' }, { id: 260, name: 'شيكو بانزا', club: 'ZAM' },
]
const ARTICLE = {
  title: 'يلا كورة يكشف.. غيابات الزمالك أمام بيراميدز وعودة ثلاثي', summary: 'تأكد غياب 6 لاعبين', tags: ['الزمالك'], publishedAt: '2026-12-26T21:00:00.000Z',
  body: 'علم يلا كورة أن فتوح ومحمود حمدي الونش للإصابة، بالإضافة إلى شيكو بانزا لتراكم البطاقات الصفراء.',
}
const check = (claims, article = ARTICLE) => checkedClaims({ answer: { claims }, article, site: 'Yallakora', url: 'https://y/1', players: PLAYERS })
const said = (over) => ({ playerId: 13, seen: 'محمود حمدي الونش', state: 'injured', official: false, ...over })

test('a short press name counts when only one man of the club has it', () => {
  assert.deepEqual(check([said({}), said({ playerId: 957, seen: 'فتوح' })]).claims.map((c) => c.playerId), [13, 957])
})

test('a name that is not there, or could be another man, is refused', () => {
  assert.match(check([said({ seen: 'أحمد شريف', playerId: 18 })]).refused[0], /not in the article/)
  assert.match(check([said({ playerId: 957, seen: 'محمود حمدي الونش' })]).refused[0], /may not be/)
  const vague = { ...ARTICLE, body: 'إصابة محمد في المران.' }
  assert.match(check([said({ playerId: 14, seen: 'محمد' })], vague).refused[0], /may not be/)
})

test('a state with no word for it in the article is refused, and one we do not use is dropped', () => {
  const calm = { ...ARTICLE, title: 'الونش', summary: '', body: 'محمود الونش في المران.' }
  assert.match(check([said({ seen: 'محمود الونش' })], calm).refused[0], /no word for it/)
  assert.deepEqual(check([said({ state: 'doubtful' })]), { claims: [], refused: [] })
})

test('«official» and the kind of injury are kept only when the article has them', () => {
  assert.equal(check([said({ official: true })]).claims[0].isOfficial, false)
  assert.equal(check([said({ official: true })], { ...ARTICLE, body: `${ARTICLE.body} في بيان رسمي.` }).claims[0].isOfficial, true)
  assert.equal(check([said({ injury: 'الرباط الصليبي' })]).claims[0].injury, undefined)
  assert.equal(check([said({ injury: 'الرباط الصليبي' })], { ...ARTICLE, body: `${ARTICLE.body} في الرباط الصليبي` }).claims[0].injury, 'الرباط الصليبي')
})

test('«إصابة» by itself is not a kind of injury', () => {
  const hurt = { ...ARTICLE, body: 'محمود حمدي الونش إصابة، للإصابة، مزق في العضلة الخلفية.' }
  for (const word of ['إصابة', 'للإصابة', 'الإصابة', '']) assert.equal(check([said({ injury: word })], hurt).claims[0].injury, undefined, word)
  assert.equal(check([said({ injury: 'مزق في العضلة الخلفية' })], hurt).claims[0].injury, 'مزق في العضلة الخلفية')
})

test('only stories about who can play are read, and none that a site repeats from a paper', () => {
  assert.equal(isWorthReading(ARTICLE), true)
  assert.equal(isWorthReading({ title: 'الأهلي يعتذر عن السوبر', summary: '' }), false)
  assert.equal(isWorthReading({ title: 'الرياضية: إصابة إمام عاشور', summary: '' }), false)
})

test('Yallakora’s list and article are read, and a changed layout is an error, not silence', () => {
  assert.deepEqual(parseList('<li PostId="579751"><a href="/x"></a><a><p>حيرة في مركز</p></a></li>'), [{ id: 579751, title: 'حيرة في مركز', summary: '' }])
  assert.throws(() => parseList('<html></html>'), /layout/)
  const html = `<script type="application/ld+json">{"@type":"NewsArticle","headline":"غيابات","description":"ملخص","keywords":"الزمالك, فتوح","datePublished":"2026-12-26T23:00:00+02:00"}</script><div class="ArticleDetails details"><p>نص الخبر</p></div><div class="detailsFooter">لينكات</div>`
  assert.deepEqual(parseArticle(html, 5), { id: 5, title: 'غيابات', summary: 'ملخص', body: 'نص الخبر', tags: ['الزمالك', 'فتوح'], publishedAt: '2026-12-26T21:00:00.000Z' })
})
