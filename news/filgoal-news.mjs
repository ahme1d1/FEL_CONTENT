/** FilGoal's news list and articles, read as facts: what, about whom, and when. Their words and photos are never used. */

import { FILGOAL } from '../live/filgoal.mjs'

const LIST = `${FILGOAL}/articles`
const TIMEOUT_MS = 20_000
/** Enough of a story to check facts against; the rest is background. */
const MAX_BODY_CHARS = 2500
/** Links to other stories, dropped into the middle of this one: their names must not count as this one's. */
const RELATED_BOX = /<div class="related[^"]*">[\s\S]*?<\/div>/g
/** Where the story ends. */
const AFTER_THE_STORY = /<div class="(?:tags|ntva_box)"/

const ENTITIES = { '&quot;': '"', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&#39;': "'", '&nbsp;': ' ' }
const plain = (html) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:quot|amp|lt|gt|nbsp|#39);/g, (e) => ENTITIES[e])
    .replace(/&#x?[0-9a-f]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** @returns {Array<{id: number, title: string, summary: string}>} newest first, as the page lists them */
export function parseList(html) {
  const items = [...html.matchAll(/<a href="\/articles\/(\d+)[^"]*">([\s\S]*?)<\/a>/g)].map(([, id, inner]) => ({
    id: Number(id),
    title: plain(/<h6>([\s\S]*?)<\/h6>/.exec(inner)?.[1] ?? ''),
    summary: plain(/<p>([\s\S]*?)<\/p>/.exec(inner)?.[1] ?? ''),
  }))
  const found = items.filter((x) => x.title)
  if (!found.length) throw new Error('FilGoal news: the page layout is not what we read; no stories found.')
  return found
}

function articleData(html, id) {
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(json)
      if (data['@type'] === 'Article' && data.datePublished) return data
    } catch {
      // Another block on the page; the one we want is checked for below.
    }
  }
  throw new Error(`FilGoal article ${id}: the page layout is not what we read; no article data found.`)
}

/** @returns {{id: number, title: string, summary: string, body: string, tags: string[], publishedAt: string}} */
export function parseArticle(html, id) {
  const data = articleData(html, id)
  const blocks = [...html.matchAll(/<div[^>]+class="details[^"]*"[^>]*>/g)]
  const text = blocks.length ? plain(html.slice(blocks.at(-1).index).replace(RELATED_BOX, ' ').split(AFTER_THE_STORY)[0]) : ''
  return {
    id,
    title: plain(String(data.headLine ?? data.name ?? '').split('|').at(-1)),
    summary: plain(data.description ?? ''),
    body: text.trim().slice(0, MAX_BODY_CHARS),
    tags: String(data.keywords ?? '').split(',').map((t) => t.trim()).filter(Boolean),
    publishedAt: new Date(data.datePublished).toISOString(),
  }
}

export function newsReader({ fetchFn = fetch } = {}) {
  const page = async (url) => {
    const res = await fetchFn(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
    return res.text()
  }
  return {
    list: async () => parseList(await page(LIST)),
    article: async (id) => parseArticle(await page(`${FILGOAL}/articles/${id}`), id),
  }
}
