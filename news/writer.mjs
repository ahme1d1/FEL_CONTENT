/**
 * Asks Google's Gemini to judge one story and write it in our own words. Free tier, so it is asked rarely:
 * only about stories pick.mjs let through.
 *
 * The key arrives in the environment and goes in a header, never in an address or a log line.
 */

const API = 'https://generativelanguage.googleapis.com/v1beta'
const TIMEOUT_MS = 75_000
/** «High demand»: common on the free tier, and usually over in seconds. */
const BUSY = 503
const BUSY_WAIT_MS = 15_000
const QUOTA_MINUTE_MS = 65_000
/**
 * The better model has a small free allowance a day, so it only writes; the lighter one, with a large one,
 * decides. Each list is tried in order, and a model whose allowance is gone is left alone.
 */
export const JUDGES = ['gemini-flash-lite-latest', 'gemini-flash-latest']
export const WRITERS = ['gemini-flash-latest', 'gemini-flash-lite-latest']

const TEXT = { type: 'STRING' }
const VERDICT = { type: 'OBJECT', properties: { post: { type: 'BOOLEAN' }, why: TEXT, weight: { type: 'INTEGER' } }, required: ['post', 'why', 'weight'] }
const STORY = {
  type: 'OBJECT',
  properties: { kind: { type: 'STRING', enum: ['news', 'quote'] }, club: TEXT, person: TEXT, role: TEXT, lines: { type: 'ARRAY', items: TEXT }, caption: TEXT },
  required: ['kind', 'club', 'person', 'role', 'lines', 'caption'],
}

const STATEMENT = { type: 'OBJECT', properties: { fits: { type: 'BOOLEAN' }, why: TEXT, lines: { type: 'ARRAY', items: TEXT } }, required: ['fits', 'why', 'lines'] }
const TRUTH = { type: 'OBJECT', properties: { isTrue: { type: 'BOOLEAN' }, why: TEXT }, required: ['isTrue', 'why'] }

const PAGE = 'أنت محرر صفحة فيسبوك اسمها Fantasy EG عن الدوري المصري.'

const JUDGE = `${PAGE} هتقرأ خبر وتقرر ينزل على الصفحة ولا لأ.

ينزل (post=true): انتقالات، إصابات، إيقافات، قرارات رسمية، بيانات الأندية، قايمة ماتش، مدرب جديد، وتصريح قوي من لاعب أو مدرب حتى لو عن مشكلة حصلت في ماتش.
ما ينزلش (post=false): خبر إداري ممل، دوري تاني، نتيجة ماتش أو هدف أو تشكيل، إشاعة، حاجة شخصية أو سياسة أو مرض أو وفاة، أو نفس موضوع حاجة نزلت قبل كده.

weight من 1 لـ 5: 5 خبر كبير عن الأهلي أو الزمالك (صفقة، إصابة نجم، إيقاف، قرار رسمي، مدرب). 4 خبر كبير عن نادي تاني أو تصريح هيعمل كلام كتير. 3 خبر جمهور النادي هيتكلم فيه. 2 خبر صغير زي مساعد أو محلل أداء أو دورة تدريب. 1 محدش هيهتم بيه.
why: سبب في 10 كلمات.`

const WRITE = `${PAGE} هتكتب خبر على كارت بالعامية المصرية البسيطة، زي ما واحد بيحكيه لصاحبه.

لو الخبر حاجة حصلت (kind=news):
- lines: تلات سطور أو سطرين، كل سطر من 12 لـ 30 حرف، بيتقروا ورا بعض كجملة واحدة. أهم كلمة أو كلمتين بين نجمتين *كده*.
- بكلامك انت. ممنوع تنقل جملة من الخبر.
- person: اسم اللاعب أو المدرب اللي الخبر عنه، أو فاضي لو الخبر عن نادي. role فاضي.

لو الخبر كلام حد قاله (kind=quote):
- انسخ جملة واحدة متصلة قالها بالنص، من غير ما تشيل أو تزود أو تجمع كلمة. لازم تكون قصيرة: 90 حرف بالكتير.
- قسّم الجملة دي على سطرين أو تلاتة، كل سطر 30 حرف بالكتير. أول سطر يبدأ بـ « وآخر سطر ينتهي بـ ». مفيش أي كلام برا القوسين.
- person اللي قاله، role وظيفته في 3 كلمات بالكتير.

في الحالتين:
- caption: سطر واحد قصير بيقول الموضوع نفسه إيه، وفي آخره إيموجي واحد. ممنوع كلام ينفع لأي خبر زي «تصريحات مهمة» و«كواليس» و«تفاصيل».
- كل رقم واسم لازم يكون في الخبر. ما تزودش معلومة ولا توقع. النفي أو الرفض لازم يبان.
- «رسمي» و«رسميا» بس لو الخبر نفسه قالها. الخبر اللي من «مصدر» مش رسمي.
- ممنوع أسئلة، ممنوع هزار، ممنوع تذكر المصدر أو اسم أي موقع أو قناة، ممنوع شرطة طويلة.
- club: كود النادي من الأندية المسموحة.

أمثلة:
{"kind":"news","club":"AHL","person":"إمام عاشور","role":"","lines":["الأهلي بينفي *رسميا* أي مفاوضات","مع *التعاون السعودي*","لضم *إمام عاشور*"],"caption":"الأهلي بيرد على أخبار إمام عاشور ❌"}
{"kind":"news","club":"GHZ","person":"","role":"","lines":["غزل المحلة بيطلب رسميا","*يلعب السوبر المصري*","بعد اعتذار الأهلي"],"caption":"المحلة عايز مكان الأهلي في السوبر 👀"}
{"kind":"quote","club":"CRA","person":"محمد بسام","role":"حارس سيراميكا","lines":["«جماهير الأهلي *حبايبي*","وحظي أني أتألق أمامه دائما»"],"caption":"محمد بسام بيتكلم عن جماهير الأهلي 🗣️"}`

const ASK = `${PAGE} هتقرأ خبر وتقرر ينفع يبقى «سؤال اليوم» ولا لأ. الكارت فيه جملة واحدة عن حاجة النادي عملها أو قررها، والناس بترد عليها «مع» أو «ضد».

ينفع (fits=true): قرار أو موقف من النادي نفسه والجمهور ممكن يختلف عليه: اعتذار عن بطولة، بيع لاعب، تجديد، تعيين مدرب، طلب رسمي، اعتراض.
ما ينفعش (fits=false): إصابة أو مرض أو وفاة، إيقاف، كلام عن أخلاق حد أو حياته، سياسة، حاجة لسه ما حصلتش، خبر من مصدر مش رسمي، مقارنة أو خناقة مع نادي تاني، أو حاجة محدش هيختلف عليها.

lines: سطرين بالظبط، كل سطر من 4 لـ 17 حرف، بيتقروا ورا بعض كجملة واحدة بالعامية المصرية. لازم اسم النادي يبقى فيها. جملة خبرية، مش سؤال، من غير رأيك ومن غير علامات. ما تزودش معلومة. استخدم نفس الفعل اللي في الخبر: لو قال «يعتذر» اكتب «اعتذر» مش «رفض». النفي أو الرفض لازم يبان.
why: السبب في 10 كلمات.

مثال: {"fits":true,"why":"قرار رسمي والجمهور مختلف عليه","lines":["الأهلي اعتذر","عن السوبر"]}`

const CONFIRM = `${PAGE} هتقرأ خبر وجملة عنه. isTrue=true بس لو الخبر بيقول الجملة دي بالظبط إنها حصلت فعلا، والنادي نفسه هو اللي عملها. لو ناقصة لدرجة تغيّر المعنى، أو لسه ما حصلتش، أو الخبر من مصدر مش رسمي، أو خبر نزل بعده بينفيه أو بيغيّره، يبقى false. كمان false لو الجملة عن إصابة أو مرض أو وفاة أو عقوبة أو خناقة. why: السبب في 10 كلمات.`

const about = ({ article, clubs, recent = [], problems = [], statement = '', later = [] }) => `الأندية المسموحة: ${clubs.join(', ')}
نزل قبل كده: ${recent.length ? recent.join(' | ') : 'مفيش'}

العنوان: ${article.title}
الملخص: ${article.summary}
النص: ${article.body}${statement ? `\n\nأخبار نزلت بعده: ${later.join(' | ') || 'مفيش'}\n\nالجملة: ${statement}` : ''}${problems.length ? `\n\nكتبته قبل كده واترفض للأسباب دي، صلّحها:\n- ${problems.join('\n- ')}` : ''}`

/** The free models behind one question: `firstOf(models, system, schema, say)` answers `(input) => object`; `say` words the input. `paceMs` rests before each question. */
export function geminiModels({ key, fetchFn = fetch, log = () => {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), paceMs = 0 }) {
  if (!key) throw new Error('Missing required environment: GEMINI_API_KEY.')
  const spent = new Set()

  async function ask({ model, system, schema, say, input }) {
    const res = await fetchFn(`${API}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: say(input) }] }],
        generationConfig: { temperature: 0.4, responseMimeType: 'application/json', responseSchema: schema },
      }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(new Error(`${model}: HTTP ${res.status} ${String(body?.error?.message ?? '').slice(0, 90)}`), { status: res.status })
    const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')
    if (!text) throw new Error(`${model} gave no answer (${body?.candidates?.[0]?.finishReason ?? body?.promptFeedback?.blockReason ?? 'empty'})`)
    return { ...JSON.parse(text), model }
  }

  async function askOnceMore(question) {
    try {
      return await ask(question)
    } catch (err) {
      // A paced job asks many questions in a row, so its first 429 is the limit of a minute, not of the day.
      if (err.status !== BUSY && !(paceMs && err.status === 429)) throw err
      await sleep(err.status === 429 ? QUOTA_MINUTE_MS : BUSY_WAIT_MS)
      return ask(question)
    }
  }

  const firstOf = (models, system, schema, say = about) => async (input) => {
    let last = new Error('every model has used its free allowance for now')
    if (paceMs) await sleep(paceMs)
    for (const model of models.filter((m) => !spent.has(m))) {
      try {
        return await askOnceMore({ model, system, schema, say, input })
      } catch (err) {
        last = err
        log(`  ${model}: ${err.message}`)
        if (err.status === 429 || err.status === 404) spent.add(model)
      }
    }
    throw last
  }
  return firstOf
}

/**
 * @returns {{judge: (input: object) => Promise<{post: boolean, why: string, weight: number}>, write: (input: object) => Promise<object>,
 *   question: (input: object) => Promise<{fits: boolean, why: string, lines: string[]}>, confirm: (input: object) => Promise<{isTrue: boolean, why: string}>}}
 *   all take {article, clubs, recent}; `write` and `question` also take the `problems` of their last try, `confirm` the `statement` and the `later` titles
 */
export function geminiWriter({ judges = JUDGES, writers = WRITERS, ...options }) {
  const firstOf = geminiModels(options)
  return { judge: firstOf(judges, JUDGE, VERDICT), write: firstOf(writers, WRITE, STORY), question: firstOf(writers, ASK, STATEMENT), confirm: firstOf(judges, CONFIRM, TRUTH) }
}
