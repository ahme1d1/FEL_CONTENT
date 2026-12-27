/**
 * One question a day under the news: something Ahly or Zamalek did, and «مع» or «ضد» (owner, 2026-12-26).
 *
 * It is made only out of a story already on the page, an hour or more after it, so people know what it is
 * about and it never competes with its own news. The writer is a language model: the statement is checked
 * here, and then a second model is asked whether the article says so, before it is drawn.
 */

import { captionFor } from '../build/author/captions.mjs'
import { lintCaption } from '../build/lint-copy.mjs'
import { putUp } from '../live/actions.mjs'
import { NEGATIVE, STRONG, flat } from './check.mjs'
import { postedToday } from './pick.mjs'

const CLUBS = { AHL: { name: 'الأهلي', dot: '🔴' }, ZAM: { name: 'الزمالك', dot: '⚪' } }
const MINUTE_MS = 60_000
export const AFTER_ITS_NEWS_MS = 60 * MINUTE_MS
const STALE_MS = 6 * 60 * MINUTE_MS
/** From an hour before a kickoff to its bonus card the page belongs to the match. */
const MATCH_FROM_MS = -60 * MINUTE_MS
const MATCH_TO_MS = 150 * MINUTE_MS
const MAX_TRIES = 2
/** Two lines in the largest letters a card has. */
const LINE_CHARS = { min: 4, max: 17 }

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
    if (!answer.fits) return deps.log(`  no question about ${article.id}: ${answer.why}`)
    problems = questionProblems({ lines: answer.lines, club, article, rules: deps.rules })
    if (!problems.length) return answer.lines.map((l) => String(l).trim())
    deps.log(`  question about ${article.id}, try ${i}: ${problems.join('; ')}`)
  }
  return null
}

const isMatchOn = (fixtures, now) =>
  fixtures.some((f) => f.status !== 'POSTPONED' && now - Date.parse(f.kickoffAt) >= MATCH_FROM_MS && now - Date.parse(f.kickoffAt) <= MATCH_TO_MS)

/** `asked` holds the stories already tried, so each costs the writer once. `deps.questionAfterMs` is a rehearsal's. */
export async function askOnce({ asked, fixtures, deps }) {
  const { ledger, clock, reader, log } = deps
  const now = clock.now()
  const book = ledger.read()
  if (postedToday({ ledger: book, now, kind: 'question' }).length || isMatchOn(fixtures, now)) return
  const age = (r) => now - Date.parse(r.ts)
  const story = postedToday({ ledger: book, now })
    .filter((r) => r.state === 'published' && r.story === 'news' && CLUBS[r.club] && !asked.has(r.id))
    .findLast((r) => age(r) >= (deps.questionAfterMs ?? AFTER_ITS_NEWS_MS) && age(r) <= STALE_MS)
  if (!story) return
  asked.add(story.id)

  const { club } = story
  const article = await reader.article(articleIdOf(story.id))
  const lines = await written({ article, club, deps })
  if (!lines) return
  const topic = lines.join(' ')
  const { isTrue, why } = await deps.writer.confirm({ article, clubs: [club], statement: topic })
  if (!isTrue) return log(`  no question about ${article.id}: «${topic}» is not what it says: ${why}`)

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
