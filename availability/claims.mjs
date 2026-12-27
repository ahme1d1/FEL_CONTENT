/**
 * What one article says about who can play, as claims that survived checking. The reader is a language model
 * and an alert cannot be taken back, so a claim counts only when the article itself holds the man's name and
 * the words that make him out: nothing the model says is taken on trust.
 */

import { flat } from '../news/check.mjs'
import { looksOurs } from '../news/pick.mjs'
import { findPlayer } from '../live/players.mjs'

/** Worth a request to the model: everything else on the two sites is not about who can play. */
const ABOUT_AVAILABILITY = /غياب|يغيب|غائب|الغائبين|إصاب|اصاب|مصاب|جراح|الرباط|مزق|كسر|إيقاف|ايقاف|موقوف|عقوب|إنذار|انذار|طرد|قائمة|يعود|عودة|جاهز|تعافي|شفاء|تأهيل|يلحق|طبي/
export const isWorthReading = ({ title, summary }) => ABOUT_AVAILABILITY.test(`${title} ${summary}`) && looksOurs({ title: title.replace(/قائمة/g, ''), summary })

/** The words that must be in the article for each state. Written flat, as `flat` leaves them. */
const PROOF = {
  injured: /اصاب|مصاب|جراح|الرباط|مزق|كسر|شد|تمزق|التهاب|عضل/,
  suspended: /ايقاف|موقوف|انذار|انذارات|بطاقات|بطاقه|طرد|عقوب/,
  back: /يعود|عاد|عوده|جاهز|تعافي|شفاء|قايمه|قائمه|شارك|يشارك/,
}
const OFFICIAL = /رسمي|بيان|اعلن|رابطه|الجهاز الطبي|طبيب/
const MAX_MATCHES = 12
const MIN_WORD = 3

/** A word of his name that no other man of his club has. */
function ownWords(player, squad) {
  const others = new Set(squad.filter((p) => p.id !== player.id).flatMap((p) => flat(p.name).split(' ')))
  return flat(player.name).split(' ').filter((w) => w.length >= MIN_WORD && !others.has(w))
}

/** Is `seen`, which is in the article, this man and nobody else of his club? */
function isHim({ player, seen, squad }) {
  if (findPlayer(squad, { club: player.club, name: seen })?.id === player.id) return true
  const said = flat(seen).split(' ')
  return ownWords(player, squad).some((w) => said.includes(w) || said.includes(`ال${w}`) || said.includes(w.replace(/^ال/, '')))
}

/**
 * @param {{answer: {claims: object[]}, article: object, site: string, url: string, players: object[]}} input
 * @returns {{claims: object[], refused: string[]}}
 */
export function checkedClaims({ answer, article, site, url, players }) {
  const text = flat([article.title, article.summary, article.body].join(' '))
  const refused = []
  const claims = (Array.isArray(answer?.claims) ? answer.claims : []).flatMap((c) => {
    const no = (why) => { refused.push(`${c.seen ?? c.playerId} (${c.state}): ${why}`); return [] }
    const player = players.find((p) => p.id === Number(c.playerId))
    if (!PROOF[c.state]) return []
    if (!player) return no('no such player')
    const seen = flat(c.seen)
    if (!seen || !text.includes(seen)) return no('that name is not in the article')
    if (!isHim({ player, seen, squad: players.filter((p) => p.club === player.club) })) return no(`${c.seen} may not be ${player.name}`)
    if (!PROOF[c.state].test(text)) return no('the article has no word for it')
    const matches = Number.isInteger(c.matches) && c.matches > 0 && c.matches <= MAX_MATCHES ? c.matches : null
    // «إصابة» alone, or «للإصابة», says nothing the status does not.
    const kindOf = String(c.injury ?? '').trim()
    const injury = c.state === 'injured' && flat(kindOf).replace(/^(ل?ل?ا?ل?اصابه|مصاب)$/, '') && text.includes(flat(kindOf)) ? kindOf : null
    return [{
      playerId: player.id, club: player.club, name: player.name, state: c.state,
      isOfficial: c.official === true && OFFICIAL.test(text),
      ...(c.state === 'suspended' ? { cause: ['third_yellow', 'red'].includes(c.cause) ? c.cause : null, matches } : {}),
      ...(injury ? { injury } : {}),
      isLong: c.isLong === true,
      site, url, title: article.title, at: article.publishedAt,
    }]
  })
  return { claims, refused }
}
