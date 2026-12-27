/**
 * One look at who can play: read what is new on both sites, decide, check each decision once more, tell the
 * app. Everything outside comes in through `deps`, and the book remembers across runs: which stories were
 * read, what each said, what was sent, which bans are running.
 *
 * In `dry` the app is not told and everything else is the same, the message to the owner included.
 */

import { clubsOf } from '../news/pick.mjs'
import { checkedClaims, isWorthReading } from './claims.mjs'
import { decide, returns } from './rule.mjs'

const HOUR_MS = 3_600_000
const FIRST_LOOK_MS = 36 * HOUR_MS
const MAX_STORIES = 60
/** A number this far behind the newest will not be published any more. */
const SETTLED_STORIES = 30
/** A busy round names thirteen. More than this at once is a page misread, not news. */
export const MAX_CHANGES = 15
const RECENT_MATCH_MS = 8 * 24 * HOUR_MS

const typed = (book, type) => book.read().filter((r) => r.type === type)
const stamp = (now) => new Date(now).toISOString()

/** The stories of one site nobody has read yet, oldest first. FilGoal numbers its own in order and lists only ten. */
async function newStories({ site, book, now, log }) {
  const read = new Set(typed(book, 'read').filter((r) => r.site === site.name).map((r) => r.story))
  const listed = (await site.reader.list()).map((x) => x.id)
  const newest = Math.max(...listed)
  const ids = site.isNumbered ? Array.from({ length: MAX_STORIES }, (_, i) => newest - MAX_STORIES + 1 + i) : listed.toSorted((a, b) => a - b)
  const out = []
  for (const id of ids.filter((x) => !read.has(x))) {
    try {
      const article = await site.reader.article(id)
      out.push(article)
    } catch (err) {
      // Anything that failed is tried again by the next run, until its number is too old to matter.
      if (site.isNumbered && id <= newest - SETTLED_STORIES) book.append({ type: 'read', site: site.name, story: id, ts: stamp(now) })
      else if (!/HTTP 404/.test(err.message)) log(`  ${site.name} ${id}: ${err.message}`)
    }
  }
  return out
}

async function readSite({ site, deps }) {
  const { book, players, model, clock, log } = deps
  const now = clock.now()
  for (const article of await newStories({ site, book, now, log })) {
    const done = () => book.append({ type: 'read', site: site.name, story: article.id, ts: stamp(now) })
    const clubs = clubsOf(article, players)
    if (now - Date.parse(article.publishedAt) > FIRST_LOOK_MS || !isWorthReading(article) || !clubs.length) { done(); continue }
    try {
      const squad = players.filter((p) => clubs.includes(p.club))
      const { claims, refused } = checkedClaims({ answer: await model.read({ article, squad }), article, site: site.name, url: site.url(article.id), players })
      for (const c of claims) book.append({ type: 'claim', ts: stamp(now), story: article.id, ...c })
      log(`  ${site.name} ${article.id} ${article.title}: ${claims.map((c) => `${c.name} ${c.state}${c.isOfficial ? ' (official)' : ''}`).join(', ') || 'nobody'}${refused.length ? ` | refused: ${refused.join('; ')}` : ''}`)
      done()
    } catch (err) {
      // Not marked as read, so the next run asks again.
      log(`  ${site.name} ${article.id}: ${err.message}`)
    }
  }
}

const BAN = /موقوف (?:(\d+) ماتش(?:ات)?|(ماتش واحد)|(ماتشين))/
const ALREADY_SERVED = [[/التاني فيهم/, 1], [/التالت فيهم/, 2]]
/** Matches left of a ban a person typed, from his own words: «موقوف 3 ماتشات، وده التاني فيهم» is two. */
export function matchesLeft(news) {
  const m = BAN.exec(news ?? '')
  if (!m) return null
  const total = m[1] ? Number(m[1]) : m[2] ? 1 : 2
  return Math.max(1, total - (ALREADY_SERVED.find(([words]) => words.test(news))?.[1] ?? 0))
}

/** Bans and injuries that were in the app before this robot, or typed by hand since: when each began, and where a ban ends. */
function noteWhatPeopleTyped({ book, players, fixtures, now }) {
  const known = (type) => new Map(typed(book, type).map((r) => [r.playerId, r]))
  const bans = known('ban'); const injuries = known('injury')
  for (const p of players) {
    if (p.newsStatus === 'SUSPENDED' && bans.get(p.id)?.news !== p.news) {
      const left = matchesLeft(p.news)
      const coming = fixtures.filter((f) => (f.home === p.club || f.away === p.club) && !['FINISHED', 'POSTPONED'].includes(f.status)).toSorted((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))
      const until = left && coming[left - 1]?.id
      if (until) book.append({ type: 'ban', playerId: p.id, news: p.news, until, ts: stamp(now) })
    }
    if (p.newsStatus === 'INJURED' && injuries.get(p.id)?.news !== p.news) book.append({ type: 'injury', playerId: p.id, news: p.news, since: stamp(now), ts: stamp(now) })
  }
}

async function appearancesOf({ injured, deps }) {
  const { fixtures, eventsOf, clock, log } = deps
  const clubs = new Set(injured.map((p) => p.club))
  const recent = fixtures.filter((f) => f.status === 'FINISHED' && clock.now() - Date.parse(f.kickoffAt) < RECENT_MATCH_MS && (clubs.has(f.home) || clubs.has(f.away)))
  const lists = await Promise.all(recent.map(async (f) => {
    try {
      return (await eventsOf(f.id)).filter((e) => e.minutes > 0).map((e) => ({ playerId: e.id, kickoffAt: f.kickoffAt, url: `https://api.fantasyeg.com/api/v1/fixtures/${f.id}/events` }))
    } catch (err) {
      log(`  the men who played ${f.home}-${f.away} could not be read: ${err.message}`)
      return []
    }
  }))
  return lists.flat()
}

const STATEMENT = { INJURED: (n) => `${n} مصاب ومش هيلعب الماتش الجاي`, SUSPENDED: (n) => `${n} موقوف ومش هيلعب الماتش الجاي`, AVAILABLE: (n) => `${n} رجع ويقدر يلعب` }

/** Each article the decision stands on is read once more, by itself. One «no» is enough to stop. */
async function isConfirmed({ change, deps }) {
  const { book, sites, model, log } = deps
  if (change.why === 'served' || change.why === 'played') return true
  const claims = typed(book, 'claim').filter((c) => c.playerId === change.playerId && change.sources.includes(c.url))
  for (const c of new Map(claims.map((x) => [x.url, x])).values()) {
    const article = await sites.find((s) => s.name === c.site).reader.article(c.story)
    const { isTrue, why } = await model.confirm({ article, statement: STATEMENT[change.newsStatus](change.name) })
    if (!isTrue) { log(`  ${change.name}: ${c.site} does not say so on a second reading: ${why}`); return false }
  }
  return true
}

const keyOf = (c) => `${c.playerId}:${c.newsStatus}:${c.news ?? ''}`
const line = (c) => `${c.newsStatus === 'AVAILABLE' ? 'back' : c.newsStatus.toLowerCase()}: ${c.name} (${c.club}, ${c.sel}% own him)${c.news ? ` ${c.news}` : ''}`

async function send({ changes, deps }) {
  const { book, mode, app, clock, log } = deps
  const done = []
  for (const change of changes) {
    const { playerId, newsStatus, news, sources, until } = change
    try {
      if (!(await isConfirmed({ change, deps }))) {
        book.append({ type: 'refused', key: keyOf(change), sources, ts: stamp(clock.now()) })
        continue
      }
      if (mode === 'on') await app.setNews({ playerId, newsStatus, news, sources })
      book.append({ type: 'set', mode, key: keyOf(change), playerId, newsStatus, news, sources, ts: stamp(clock.now()) })
      if (until && mode === 'on') book.append({ type: 'ban', playerId, news, until, ts: stamp(clock.now()) })
      if (newsStatus === 'INJURED' && mode === 'on') book.append({ type: 'injury', playerId, news, since: stamp(clock.now()), ts: stamp(clock.now()) })
      done.push(change)
      log(`  ${mode === 'on' ? 'SET' : 'WOULD SET'} ${line(change)}  ${sources.join(' ')}`)
    } catch (err) {
      log(`  ${change.name}: not set this time: ${err.message}`)
    }
  }
  return done
}

/** Things to tell the owner once. */
async function tell({ done, disagreements, deps }) {
  const { book, mode, notify, clock } = deps
  const told = new Set(typed(book, 'told').map((r) => r.key))
  const news = disagreements.map((d) => ({ ...d, key: `disagree:${d.playerId}:${d.said.toSorted().join('|')}` })).filter((d) => !told.has(d.key))
  for (const { key } of news) book.append({ type: 'told', key, ts: stamp(clock.now()) })
  const parts = [
    ...(done.length ? [`${mode === 'on' ? 'Player news set in the app' : 'TRIAL, nothing was changed. The app would now say'}:\n${done.map((c) => `${line(c)}\n${c.sources.slice(0, 2).join('\n')}`).join('\n')}`] : []),
    ...(news.length ? [`The sites disagree, so nothing was changed:\n${news.map((d) => `${d.name} (${d.club}, ${d.sel}% own him): ${d.said.join(', ')}\n${d.sources.join('\n')}`).join('\n')}`] : []),
  ]
  if (parts.length) await notify({ text: `FEL availability\n\n${parts.join('\n\n')}` })
}

export async function lookOnce(deps) {
  const { book, sites, players, fixtures, mode, clock, log, notify } = deps
  const now = clock.now()
  noteWhatPeopleTyped({ book, players, fixtures, now })
  for (const site of sites) await readSite({ site, deps }).catch((err) => log(`  ${site.name} could not be read: ${err.message}`))
  await book.save()

  const { changes, disagreements, waiting } = decide({ claims: typed(book, 'claim'), players, fixtures, now })
  const latest = (type) => [...new Map(typed(book, type).map((r) => [r.playerId, r])).values()]
  const injured = players.filter((p) => p.newsStatus === 'INJURED')
  const back = returns({ bans: latest('ban'), injuries: latest('injury'), appearances: await appearancesOf({ injured, deps }), players, fixtures })
  const settled = new Set([...typed(book, 'refused').map((r) => `${r.key}|${r.sources.join()}`), ...typed(book, 'set').filter((r) => mode === 'dry' && r.mode === 'dry').map((r) => r.key)])
  const isNew = (c) => !settled.has(keyOf(c)) && !settled.has(`${keyOf(c)}|${c.sources.join()}`)
  const backIds = new Set(back.map((c) => c.playerId))
  const wanted = [...back, ...changes.filter((c) => !backIds.has(c.playerId))].filter(isNew)
  for (const w of waiting) log(`  waiting for a second site: ${w.name} (${w.said.join(', ')})`)
  if (wanted.length > MAX_CHANGES) {
    log(`  ${wanted.length} changes at once: none sent`)
    await notify({ text: `FEL availability: ${wanted.length} players changed at once, which looks like a page misread, so nothing was changed. Please look at the run.` })
    return []
  }
  const done = await send({ changes: wanted, deps })
  await tell({ done, disagreements, deps })
  await book.save()
  return done
}
