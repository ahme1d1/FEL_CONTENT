/**
 * Asks Google's Gemini to judge one story and write it in our own words. Free tier, so it is asked rarely:
 * only about stories pick.mjs let through, once each.
 *
 * The key arrives in the environment and goes in a header, never in an address or a log line.
 */

const API = 'https://generativelanguage.googleapis.com/v1beta'
const TIMEOUT_MS = 45_000
/** «High demand»: common on the free tier, and usually over in seconds. */
const BUSY = 503
const BUSY_WAIT_MS = 15_000
/** Tried in this order; the next one is used when a model's free allowance for the day is gone. */
export const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest']

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    post: { type: 'BOOLEAN' }, why: { type: 'STRING' }, weight: { type: 'INTEGER' }, kind: { type: 'STRING', enum: ['news', 'quote'] },
    club: { type: 'STRING' }, person: { type: 'STRING' }, role: { type: 'STRING' }, lines: { type: 'ARRAY', items: { type: 'STRING' } }, caption: { type: 'STRING' },
  },
  required: ['post', 'why', 'weight', 'kind', 'club', 'person', 'role', 'lines', 'caption'],
}

const RULES = `أنت محرر صفحة فيسبوك اسمها Fantasy EG عن الدوري المصري. هتقرأ خبر وتقرر ينزل ولا لأ، ولو ينزل تكتبه بكلامك.

ينزل (post=true) لو الخبر يهم جمهور الكرة في مصر: انتقالات، إصابات، إيقافات، قرارات رسمية، بيانات الأندية، قايمة ماتش، مدرب جديد، تصريح قوي من لاعب أو مدرب.
ما ينزلش (post=false) لو: خبر إداري ممل، خبر عن دوري تاني، نتيجة ماتش أو هدف أو تشكيل، إشاعة، حاجة شخصية أو سياسة أو وفاة، أو نفس موضوع حاجة نزلت قبل كده.

الكتابة:
- lines: سطرين أو تلاتة، كل سطر من 12 لـ 30 حرف، بيتقروا ورا بعض كجملة واحدة بالعامية المصرية البسيطة. حط أهم كلمة أو كلمتين بين نجمتين *كده*.
- اكتب بكلامك انت. ممنوع تنقل 6 كلمات ورا بعض من الخبر، إلا في التصريح.
- caption: سطر واحد قصير بيقول ده خبر عن إيه، من غير ما يكرر كلام الكارت، وفي آخره إيموجي واحد.
- ممنوع أسئلة، ممنوع هزار، ممنوع تذكر المصدر أو اسم أي موقع، ممنوع شرطة طويلة.
- كل رقم واسم لازم يكون موجود في الخبر. ما تزودش أي معلومة ولا توقع. لو الخبر نفي أو رفض، لازم يبان إنه نفي أو رفض.
- kind=quote لو الخبر تصريح: person اللي قاله، role وظيفته في 3 كلمات بالكتير. lines كلها كلامه هو بالنص وبس: أول سطر يبدأ بـ « وآخر سطر ينتهي بـ ». اختار أقوى جملة قالها وقسّمها على السطور. ممنوع تكتب اسمه أو «قال» أو «أكد» جوه lines، لأن اسمه مكتوب على الكارت.
- person: اسم اللاعب أو المدرب اللي الخبر عنه، أو فاضي لو الخبر عن نادي. role فاضي لو مش تصريح.
- club: كود النادي من القايمة.
- «رسميا» و«رسمي» بس لو الخبر نفسه قال إنه رسمي. لو الخبر من «مصدر» يبقى مش رسمي.
- caption لازم يقول الموضوع نفسه. ممنوع كلام ينفع لأي خبر زي «تصريحات مهمة» و«كواليس جديدة».
- weight من 1 لـ 5: 5 خبر كبير عن الأهلي أو الزمالك (صفقة، إصابة نجم، إيقاف، قرار رسمي، مدرب). 3 خبر جمهور النادي هيتكلم فيه. 2 خبر صغير زي مساعد أو محلل أداء أو دورة تدريب. 1 محدش هيهتم بيه.

أمثلة:
{"lines":["الأهلي بينفي *رسميا* أي مفاوضات","مع *التعاون السعودي*","لضم *إمام عاشور*"],"caption":"الأهلي بيرد على أخبار إمام عاشور ❌"}
{"lines":["غزل المحلة بيطلب رسميا","*يلعب السوبر المصري*","بعد اعتذار الأهلي"],"caption":"المحلة عايز مكان الأهلي في السوبر 👀"}
{"kind":"quote","person":"محمد بسام","role":"حارس سيراميكا","lines":["«جماهير الأهلي *حبايبي*","وحظي أني أتألق أمامه دائما»"],"caption":"محمد بسام بيتكلم عن جماهير الأهلي 🗣️"}`

const about = ({ article, clubs, recent }) => `الأندية المسموحة: ${clubs.join(', ')}
نزل قبل كده: ${recent.length ? recent.join(' | ') : 'مفيش'}

العنوان: ${article.title}
الملخص: ${article.summary}
النص: ${article.body}`

/** @returns {{write: (input: {article: object, clubs: string[], recent: string[]}) => Promise<object>}} */
export function geminiWriter({ key, fetchFn = fetch, models = MODELS, log = () => {}, sleep = null }) {
  if (!key) throw new Error('Missing required environment: GEMINI_API_KEY.')
  const spent = new Set()
  const rest = (ms) => new Promise((r) => setTimeout(r, ms))

  async function ask(model, input) {
    const res = await fetchFn(`${API}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: RULES }] },
        contents: [{ role: 'user', parts: [{ text: about(input) }] }],
        generationConfig: { temperature: 0.4, responseMimeType: 'application/json', responseSchema: SCHEMA },
      }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(new Error(`${model}: HTTP ${res.status} ${String(body?.error?.message ?? '').slice(0, 160)}`), { status: res.status })
    const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')
    if (!text) throw new Error(`${model} gave no answer (${body?.candidates?.[0]?.finishReason ?? body?.promptFeedback?.blockReason ?? 'empty'})`)
    return { ...JSON.parse(text), model }
  }

  return {
    write: async (input) => {
      let last = new Error('every model has used its free allowance for now')
      for (const model of models.filter((m) => !spent.has(m))) {
        try {
          return await ask(model, input).catch(async (err) => {
            if (err.status !== BUSY) throw err
            await (sleep ?? rest)(BUSY_WAIT_MS)
            return ask(model, input)
          })
        } catch (err) {
          last = err
          log(`  ${err.message}`)
          if (err.status === 429 || err.status === 404) spent.add(model)
        }
      }
      throw last
    },
  }
}
