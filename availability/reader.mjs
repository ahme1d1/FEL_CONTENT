/** Asks the free model who an article says is out or back, and then whether it really says so. */

import { JUDGES, geminiModels } from '../news/writer.mjs'

const TEXT = { type: 'STRING' }
const CLAIM = {
  type: 'OBJECT',
  properties: {
    playerId: { type: 'INTEGER' }, seen: TEXT, state: { type: 'STRING', enum: ['injured', 'suspended', 'back', 'doubtful', 'other'] },
    injury: TEXT, cause: { type: 'STRING', enum: ['third_yellow', 'red', 'other', 'none'] }, matches: { type: 'INTEGER' }, isLong: { type: 'BOOLEAN' }, official: { type: 'BOOLEAN' },
  },
  required: ['playerId', 'seen', 'state', 'injury', 'cause', 'matches', 'isLong', 'official'],
}
const CLAIMS = { type: 'OBJECT', properties: { claims: { type: 'ARRAY', items: CLAIM } }, required: ['claims'] }
const TRUTH = { type: 'OBJECT', properties: { isTrue: { type: 'BOOLEAN' }, why: TEXT }, required: ['isTrue', 'why'] }

const READ = `هتقرأ خبر من موقع رياضي مصري وتطلع منه مين من اللاعيبة مش هيقدر يلعب ماتش فريقه الجاي، ومين رجع. القايمة فيها رقم كل لاعب واسمه.

لكل لاعب الخبر بيقول عليه حاجة واضحة:
- playerId: رقمه من القايمة بالظبط. لو اسمه مش في القايمة، أو ممكن يبقى أكتر من لاعب، ما تكتبوش.
- seen: اسمه زي ما مكتوب في الخبر بالحرف.
- state: injured لو مصاب ومش هيلعب، suspended لو موقوف، back لو رجع للتشكيل أو القايمة أو التدريبات الجماعية بعد غياب، doubtful لو لسه مش أكيد، other لو غايب لسبب تاني (فني، منتخب، مرض، إجازة) أو لو الخبر بيحكي عن إصابة قديمة خلصت.
- injury: نوع الإصابة بكلمات الخبر نفسها، من غير كلمة إصابة لو مش لازمة، أو فاضي.
- cause: third_yellow للإنذار التالت أو تراكم الإنذارات، red للطرد، other لعقوبة تانية، none لو مش موقوف.
- matches: عدد ماتشات الإيقاف لو مكتوب، أو 0.
- isLong: true بس لو الخبر بيقول إنه هيغيب أكتر من أسبوعين.
- official: true بس لو النادي أو الرابطة أو طبيب الفريق هو اللي أعلن، مش لو الموقع بيقول «علم» أو «مصدر».

لاعيبة بس، مش مدربين. لو الخبر مش بيقول حاجة أكيدة، رجّع claims فاضية.`

const CONFIRM = `هتقرأ خبر وجملة عن لاعب. isTrue=true بس لو الخبر بيقول الجملة دي عن اللاعب ده بالذات وبشكل أكيد، وعن دلوقتي مش عن إصابة أو إيقاف قديم. لو فيه شك يبقى false. why: السبب في 10 كلمات.`

const story = ({ article }) => `العنوان: ${article.title}\nالملخص: ${article.summary}\nالنص: ${article.body}\nتاريخ الخبر: ${article.publishedAt}`
const withSquads = (input) => `القايمة:\n${input.squad.map((p) => `${p.id}: ${p.name} (${p.clubName ?? p.club})`).join('\n')}\n\n${story(input)}`
const withStatement = (input) => `${story(input)}\n\nالجملة: ${input.statement}`

/** The free tier allows about fifteen questions a minute, and the news job uses the same key. */
const PACE_MS = 5_000

export function availabilityReader(options) {
  const firstOf = geminiModels({ paceMs: PACE_MS, ...options })
  return { read: firstOf(JUDGES, READ, CLAIMS, withSquads), confirm: firstOf(JUDGES, CONFIRM, TRUTH, withStatement) }
}
