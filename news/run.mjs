/**
 * One look at the news: what is new, what is ours, what survives the checks, and posting it.
 *
 * Everything outside comes in through `deps`, so a whole day runs in a test and a dry run is this same
 * code with a publisher that posts nothing. `seen` holds every story already dealt with, so each one costs
 * at most one request to the writer.
 */

import { putUpAndSave } from '../live/actions.mjs'
import { flat, problemsWith } from './check.mjs'
import { clubsOf, dailyMax, isOpen, looksOurs, newsId, postedToday, refusal } from './pick.mjs'
import { newsCaption, newsCard } from './story.mjs'

/** A story of less weight waits for nothing: it is left out. Match nights are full, so they ask for more. */
export const MIN_WEIGHT = { match: 4, quiet: 3 }
const MAX_TRIES = 3

/** Written, checked, and written again knowing what was wrong with it. */
async function written({ input, deps }) {
  const { writer, players, rules, log } = deps
  let problems = []
  for (let i = 1; i <= MAX_TRIES; i += 1) {
    const story = await writer.write({ ...input, problems })
    problems = problemsWith({ story, article: input.article, players, rules })
    if (!problems.length) return story
    log(`  ${input.article.id} try ${i}: ${problems.join('; ')}`)
  }
  return null
}

async function consider({ item, seen, deps, max, minWeight }) {
  const { reader, ledger, log, clock } = deps
  seen.add(item.id)
  if (!looksOurs(item)) return
  const article = await reader.article(item.id)
  const why = refusal({ article, now: clock.now(), players: deps.players })
  if (why) return log(`  no  ${item.id} ${article.title}: ${why}`)
  const today = postedToday({ ledger: ledger.read(), now: clock.now() })
  if (today.length >= max) return log(`  no  ${item.id} ${article.title}: ${max} posted today already`)

  const no = (reason) => log(`  no  ${item.id} ${article.title}: ${reason}`)
  const input = { article, clubs: clubsOf(article, deps.players), recent: today.map((r) => r.title) }
  const verdict = await deps.writer.judge(input)
  if (!verdict.post) return no(verdict.why)
  if (verdict.weight < minWeight) return no(`weight ${verdict.weight}`)
  const story = await written({ input, deps })
  if (!story) return no('nothing written passed the checks')
  // One interview becomes three articles; the page gets the first.
  if (story.person && today.some((r) => r.person && flat(r.person) === flat(story.person))) return log(`  no  ${item.id} ${article.title}: ${story.person} is on the page today already`)
  // The writer took a while; a story that went stale meanwhile is not news.
  const late = refusal({ article, now: clock.now(), players: deps.players })
  if (late) return log(`  no  ${item.id} ${article.title}: ${late}`)

  log(`  yes ${item.id} ${article.title}`)
  await putUpAndSave({
    id: newsId(item.id),
    source: newsCard({ story, players: deps.players }),
    caption: newsCaption(story),
    details: { kind: 'news', title: article.title, person: story.person || null, club: story.club, story: story.kind },
    fixture: { home: story.club, away: 'news', homeClub: { short: article.title }, awayClub: { short: 'FilGoal' } },
    deps,
    alert: { once: async (_key, text) => deps.notify({ text }) },
  })
}

export async function lookOnce({ seen, fixtures, deps }) {
  const now = deps.clock.now()
  if (!isOpen(now)) return
  const max = dailyMax({ fixtures, now })
  const known = new Set(deps.ledger.read().map((r) => r.id))
  const items = (await deps.reader.list()).filter((x) => !seen.has(x.id) && !known.has(newsId(x.id)))
  for (const item of items.toReversed()) {
    try {
      await consider({ item, seen, deps, max, minWeight: max === dailyMax({ fixtures: [], now }) ? MIN_WEIGHT.quiet : MIN_WEIGHT.match })
    } catch (err) {
      deps.log(`  ${item.id}: ${err.message}`)
    }
  }
}
