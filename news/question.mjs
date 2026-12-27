/**
 * One question a day under the news: something Ahly or Zamalek did, and «مع» or «ضد» (owner, 2026-12-26).
 *
 * It is made only out of a story already on the page, an hour or more after it, so people know what it is
 * about and it never competes with its own news. The writer is a language model, so what is never up for
 * a vote is ruled out by its words before any model is asked, the statement is checked here, and a second
 * model is asked whether it is still true, knowing what came out since.
 */

import { captionFor } from '../build/author/captions.mjs'
import { lintCaption } from '../build/lint-copy.mjs'
import { putUp } from '../live/actions.mjs'
import { record } from '../publish/ledger.mjs'
import { NEGATIVE, STRONG, flat } from './check.mjs'
import { cairoDateAt, postedToday } from './pick.mjs'

const CLUBS = { AHL: { name: 'الأهلي', dot: '🔴' }, ZAM: { name: 'الزمالك', dot: '⚪' } }
const MINUTE_MS = 60_000
export const AFTER_ITS_NEWS_MS = 60 * MINUTE_MS
const STALE_MS = 6 * 60 * MINUTE_MS
/** From an hour before a kickoff to its bonus card the page belongs to the match. */
const MATCH_FROM_MS = -60 * MINUTE_MS
const MATCH_TO_MS = 150 * MINUTE_MS
const MAX_TRIES = 2
/** The good model's free allowance is about twenty answers a day, and the news needs most of it. */
const MAX_STORIES_A_DAY = 3
/** Nobody votes on a man's health, a death, a punishment or a fight, nor on a rumour or a club denying one. */
const NOT_FOR_A_VOTE =
  /إصاب|اصاب|مصاب|جراح|مريض|مرض|علاج|مستشفى|وفاة|توفي|رحيل والد|عزاء|حداد|إيقاف|ايقاف|موقوف|عقوب|طرد|حبس|محكمة|قضية|نيابة|بلاغ|اشتباك|اعتداء|شجار|عنصري|إهانة|سياس|مصدر|يكشف حقيقة|مبدئيا|تقارير|(^|\s)(ب?ينفي|ب?تنفي|نفى|نفت|نفي)(\s|$)/
/** Two lines in the largest letters a card has. */
const LINE_CHARS = { min: 4, max: 17 }

export const isForAVote = ({ title, summary }) => !NOT_FOR_A_VOTE.test(`${title} ${summary}`)

export const questionId = (articleId) => `question-${articleId}-fb-feed`
const articleIdOf = (newsId) => Number(/^news-(\d+)-/.exec(newsId)?.[1])

/** @returns {string[]} what is wrong with the statement; empty means it may be drawn */
export function questionProblems({ lines, club, article, rules }) {
  const text = (Array.isArray(lines) ? lines : []).map((l) => String(l).trim())
  const all = text.join(' ')
  const source = flat([article.title, article.summary, article.body].join(' '))
  const problems = []
  if (text.length !== 2) problems.push(`${text.length} lines, not two`)
  for (const l of text) if (l.length < LINE_CHARS.min || l.length > LINE_CHARS.max) problems.push(`a line of ${l.length} letters: ${l}`)
  if (!flat(all).includes(flat(CLUBS[club].name))) problems.push(`${CLUBS[club].name} is not in it`)
  if (NOT_FOR_A_VOTE.test(all)) problems.push('it is about something nobody votes on')
  if (/[?؟*«»]/.test(all)) problems.push('it must be a plain statement')
  for (const n of flat(all).match(/\d+/g) ?? []) if (!(source.match(/\d+/g) ?? []).includes(n)) problems.push(`the number ${n} is not in the article`)
  for (const word of STRONG) if (flat(all).includes(flat(word)) && !source.includes(flat(word))) problems.push(`«${word}» is not in the article`)
  if (NEGATIVE.test(` ${flat(article.title)} `) && !NEGATIVE.test(` ${flat(all)} `)) problems.push('the article says no and this does not')
  for (const f of lintCaption({ text: `${all} ⚽`, platform: 'facebook', rules }).findings) problems.push(`${f.ruleId}: ${f.message}`)
  return problems
}

async function written({ article, club, deps }) {
  let problems = []
  for (let i = 1; i <= MAX_TRIES; i += 1) {
    const answer = await deps.writer.question({ article, clubs: [club], problems })
    if (!answer.fits) return { why: answer.why }
    problems = questionProblems({ lines: answer.lines, club, article, rules: deps.rules })
    if (!problems.length) return { lines: answer.lines.map((l) => String(l).trim()) }
  }
  return { why: problems.join('; ') }
}

const isMatchOn = (fixtures, now) =>
  fixtures.some((f) => f.status !== 'POSTPONED' && now - Date.parse(f.kickoffAt) >= MATCH_FROM_MS && now - Date.parse(f.kickoffAt) <= MATCH_TO_MS)

/** The statement for this story, or why there is none. */
async function statementFor({ article, club, later, deps }) {
  if (!isForAVote(article)) return { why: 'nobody votes on that' }
  const { lines, why } = await written({ article, club, deps })
  if (!lines) return { why }
  const verdict = await deps.writer.confirm({ article, clubs: [club], statement: lines.join(' '), later })
  return verdict.isTrue ? { lines } : { why: `«${lines.join(' ')}»: ${verdict.why}` }
}

/** `asked` keeps a story whose try broke from being tried every three minutes; one that was turned down is in the ledger. `deps.questionAfterMs` is a rehearsal's. */
export async function askOnce({ asked, fixtures, deps }) {
  const { ledger, clock, reader, log } = deps
  const now = clock.now()
  const book = ledger.read()
  if (postedToday({ ledger: book, now, kind: 'question' }).length || isMatchOn(fixtures, now)) return
  const tried = new Set(book.filter((r) => r.kind === 'question' && cairoDateAt(Date.parse(r.ts)) === cairoDateAt(now)).map((r) => r.id))
  if (tried.size >= MAX_STORIES_A_DAY) return
  const age = (r) => now - Date.parse(r.ts)
  const today = postedToday({ ledger: book, now }).filter((r) => r.state === 'published')
  // Only a club's newest story: an older one may have been answered, or denied, by it.
  const story = Object.keys(CLUBS)
    .map((club) => today.findLast((r) => r.club === club))
    .find((r) => r && r.story === 'news' && !asked.has(r.id) && !tried.has(questionId(articleIdOf(r.id))) && age(r) >= (deps.questionAfterMs ?? AFTER_ITS_NEWS_MS) && age(r) <= STALE_MS)
  if (!story) return
  asked.add(story.id)

  const { club } = story
  const article = await reader.article(articleIdOf(story.id))
  const later = (await reader.list()).filter((x) => x.id > article.id).map((x) => x.title)
  const { lines, why } = await statementFor({ article, club, later, deps })
  if (!lines) {
    log(`  no question about ${article.id} ${article.title}: ${why}`)
    ledger.append(record(questionId(article.id), 'skipped', { ts: new Date(now).toISOString(), kind: 'question', reason: why }))
    return ledger.save()
  }
  const topic = lines.join(' ')

  await putUp({
    id: questionId(article.id),
    source: { card: 'V2_QUESTION', engine: 'v2', slug: 'question', data: { club, lines } },
    caption: captionFor({ kind: 'newsQuestion', platform: 'facebook', gameweek: 0, dayIndex: 0, vars: { topic, dot: CLUBS[club].dot } }),
    details: { kind: 'question', club, title: topic },
    fixture: { home: club, away: 'question', homeClub: { short: CLUBS[club].name }, awayClub: { short: topic } },
    deps,
    alert: { once: async (_key, text) => deps.notify({ text }) },
  })
}
