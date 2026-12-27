/**
 * Which stories are worth asking about. Pure, and free: everything ruled out here costs no request.
 *
 * Fresh stories about a club of our league, told by the club or by FilGoal itself. What FilGoal repeats
 * from another paper is left out: on 26 Dec 2026 it carried «الأهلي يوافق على إعارة إمام عاشور» from a
 * Saudi daily, and the club's official denial forty-four minutes later.
 */

const MINUTE_MS = 60_000
/** The owner wants news while it is news (2026-12-27). */
export const FRESH_MS = 30 * MINUTE_MS
const OPENS_AT_HOUR = 12
/** Posts a day, by whether our league plays that day: match nights are full already. */
export const DAILY_MAX = { match: 3, quiet: 6 }

/** How FilGoal tags our clubs. The Arabic names in our own data are longer or shorter than these. */
export const CLUB_TAGS = {
  الأهلي: 'AHL', الزمالك: 'ZAM', بيراميدز: 'PYR', المصري: 'MAS', 'المصري البورسعيدي': 'MAS', 'سيراميكا كليوباترا': 'CRA', سيراميكا: 'CRA',
  إنبي: 'ENP', 'الشرقية إنبي': 'ENP', 'غزل المحلة': 'GHZ', الجونة: 'GON', 'الاتحاد السكندري': 'ITT', 'مودرن سبورت': 'MOD', 'المقاولون العرب': 'MOK',
  'البنك الأهلي': 'NBE', بتروجت: 'PTJ', 'م.السويس بتروجت': 'PTJ', سموحة: 'SMC', 'طلائع الجيش': 'TLG', 'وادي دجلة': 'WDY', زد: 'ZED', 'زد إف سي': 'ZED', 'أبو قير للأسمدة': 'ABQ', القناة: 'QAN', 'بترول أسيوط': 'ASY',
}

/** «الرياضية: …», «ذا أثلتيك: …»: a paper's name before the colon. A person's name there is a quote, which is fine. */
const PAPERS = /^(?:صحيفة|تقارير|تقرير|مصادر|الرياضية|العرب|الشرق|اليوم|عكاظ|الوطن|الراية|ذا |ماركا|آس|موندو|سبورت|ليكيب|جازيتا|كورييري|سكاي|بي بي سي|ديلي|لا جازيتا|فابريزيو|رومانو)[^:]{0,24}:/
const SECOND_HAND = /كشفت تقارير|تقارير صحفية|وفقا لصحيفة|بحسب صحيفة|أفادت تقارير|زعمت/
/** Other sports, other teams, and what our own live posts already carry. */
const NOT_OURS = /كرة سلة|كرة طائرة|كرة يد|كرة اليد|سيدات|النسائية|ناشئ|مواليد|شباب الأهلي دبي|بث مباشر|مباشر|تشكيل|انتهت|نتيجة مباراة|موعد مباراة|معلق|القنوات الناقلة|استفتاء|بالفيديو|فيديو|صور/

/** Many stories are tagged with the men in them and not with a club, so a man of ours stands for his. */
const clubOfMan = (tag, players) => {
  const his = new Set(players.filter((p) => p.name === tag).map((p) => p.club))
  return his.size === 1 ? [...his][0] : null
}
export const clubsOf = (article, players = []) => [...new Set(article.tags.map((t) => CLUB_TAGS[t] ?? clubOfMan(t, players)).filter(Boolean))]

/** From the list alone, before the article is opened. */
export function looksOurs({ title, summary }) {
  if (NOT_OURS.test(title)) return false
  return !PAPERS.test(title) && !SECOND_HAND.test(`${title} ${summary}`)
}

/** @returns {string|null} why this story is not ours to post, or null when it may be asked about */
export function refusal({ article, now, players = [] }) {
  const age = now - Date.parse(article.publishedAt)
  if (age > FRESH_MS) return `it is ${Math.round(age / MINUTE_MS)} minutes old`
  if (!looksOurs(article)) return 'it is second-hand, or not our kind of story'
  if (!clubsOf(article, players).length) return 'it is about no club of ours'
  return null
}

const cairo = (now, options) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', ...options }).format(now)
export const cairoDateAt = (now) => cairo(now, { year: 'numeric', month: '2-digit', day: '2-digit' })
/** Noon to midnight, Cairo. */
export const isOpen = (now) => Number(cairo(now, { hour: '2-digit', hourCycle: 'h23' })) >= OPENS_AT_HOUR

const SENT = new Set(['claimed', 'published', 'unconfirmed'])
/** What has gone out today, newest last. */
export const postedToday = ({ ledger, now, kind = 'news' }) => {
  const byId = new Map(ledger.filter((r) => r.kind === kind).map((r) => [r.id, r]))
  return [...byId.values()].filter((r) => SENT.has(r.state) && cairoDateAt(Date.parse(r.ts)) === cairoDateAt(now))
}

export const dailyMax = ({ fixtures, now }) =>
  fixtures.some((f) => f.status !== 'POSTPONED' && cairoDateAt(Date.parse(f.kickoffAt)) === cairoDateAt(now)) ? DAILY_MAX.match : DAILY_MAX.quiet

export const newsId = (id) => `news-${id}-fb-feed`
