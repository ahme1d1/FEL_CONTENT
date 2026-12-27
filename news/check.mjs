/**
 * What a written story must pass before it is drawn. The writer is a language model, so nothing it says is
 * taken on trust: every name, number and quote has to be in the article, and the words have to be ours.
 */

import { lintCaption } from '../build/lint-copy.mjs'
import { findPlayer } from '../live/players.mjs'
import { clubsOf } from './pick.mjs'

const LINES = { min: 2, max: 3 }
const LINE_CHARS = { min: 6, max: 34 }
const MAX_CAPTION_CHARS = 90
/** A run this long is their sentence. Seven can be only names: «مفاوضات مع التعاون السعودي لضم إمام عاشور». */
const COPIED_WORDS = 8

/** One spelling for comparing: no marks, one alef, one yeh, Western digits. */
export const flat = (text) =>
  String(text ?? '')
    .replace(/[\u064B-\u0652\u0640*«»"“”'‘’.,،؛:!?؟()\[\]\-–—\u200E\u200F]/g, ' ')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/\s+/g, ' ')
    .trim()

export const NEGATIVE = /(^|\s)(ينفي|نفي|بينفي|نفت|تنفي|يرفض|رفض|بيرفض|لن|لم|ليس|عدم|يعتذر|اعتذر|مش|مفيش|من غير|الغاء|يلغي|لا)(\s|$)/

function copiedRun(written, source) {
  const words = flat(written).split(' ')
  const whole = ` ${flat(source)} `
  for (let i = 0; i + COPIED_WORDS <= words.length; i += 1) {
    const run = words.slice(i, i + COPIED_WORDS).join(' ')
    if (whole.includes(` ${run} `)) return run
  }
  return null
}

/** Words that make a story bigger than it is. «رسميا» was written over a story from an unnamed source. */
export const STRONG = ['رسمي', 'عاجل', 'حصري', 'مؤكد', 'نهائي', 'خطير', 'مفاج']
/** A caption that would fit any story says nothing. */
const EMPTY_CAPTION = /تصريحات (مهمة|قوية|نارية|جديدة)|كواليس جديدة|خبر (مهم|جديد)|تفاصيل|مفاجأة/

const quotesIn = (text) => [...text.matchAll(/«([^»]+)»/g)].map((m) => m[1])

/** @returns {string[]} what is wrong with it; empty means it may be posted */
export function problemsWith({ story, article, players, rules }) {
  const source = [article.title, article.summary, article.body, article.tags.join(' ')].join(' ')
  const lines = Array.isArray(story.lines) ? story.lines.map(String) : []
  const card = lines.join(' ')
  const all = `${card} ${story.caption ?? ''}`
  const has = (text) => ` ${flat(source)} `.includes(` ${flat(text)} `)
  const problems = []
  const fail = (why) => problems.push(why)

  if (!['news', 'quote'].includes(story.kind)) fail(`unknown kind «${story.kind}»`)
  if (!clubsOf(article, players).includes(story.club)) fail(`${story.club} is not a club this article is about`)
  if (lines.length < LINES.min || lines.length > LINES.max) fail(`${lines.length} lines on the card`)
  for (const l of lines) {
    const size = l.replace(/\*/g, '').length
    if (size < LINE_CHARS.min || size > LINE_CHARS.max) fail(`a line of ${size} letters: ${l}`)
    if ((l.match(/\*/g) ?? []).length % 2) fail(`an unclosed * in: ${l}`)
  }
  for (const n of flat(all).match(/\d+/g) ?? []) if (!(flat(source).match(/\d+/g) ?? []).includes(n)) fail(`the number ${n} is not in the article`)
  for (const word of STRONG) if (flat(all).includes(flat(word)) && !flat(source).includes(flat(word))) fail(`«${word}» is not in the article`)
  if (EMPTY_CAPTION.test(story.caption ?? '')) fail('the caption would fit any story')
  if (/[?؟]/.test(all)) fail('it asks a question')
  if (/المصدر|في الجول/.test(all)) fail('it names the source')

  if (story.kind === 'quote') {
    const quotes = quotesIn(card)
    if (!/^«[^»]+»$/.test(card.replace(/\*/g, '').trim())) fail('a quote card holds the quote alone, between « and »')
    if (!story.person) fail('a quote with nobody saying it')
    for (const q of quotes) if (!has(q)) fail(`«${q}» is not what was said`)
  } else {
    const run = copiedRun(card, source)
    if (run) fail(`copied word for word: ${run}`)
  }
  if (NEGATIVE.test(` ${flat(article.title)} `) && !NEGATIVE.test(` ${flat(card)} `)) fail('the article says no and the card does not')
  if (story.person && !has(story.person) && !findPlayer(players, { club: story.club, name: story.person })) fail(`${story.person} is not in the article`)

  const caption = String(story.caption ?? '').trim()
  if (!caption || caption.length > MAX_CAPTION_CHARS || caption.includes('\n')) fail('the caption is not one short line')
  for (const text of [caption, card.replace(/\*/g, '') + ' ⚽']) for (const f of lintCaption({ text, platform: 'facebook', rules }).findings) fail(`${f.ruleId}: ${f.message}`)
  return [...new Set(problems)]
}
