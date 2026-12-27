/** Yallakora's Egyptian league news, read as facts. The second site: FilGoal alone has been wrong about a player before. */

const LIST = 'https://www.yallakora.com/tour-news/160/x'
const TIMEOUT_MS = 20_000
const MAX_BODY_CHARS = 2500
/** Where the story ends and links to others begin. */
const AFTER_THE_STORY = /class="(?:detailsFooter|articleSocial euroSocial bottomSocial|tags)/

const ENTITIES = { '&quot;': '"', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&#39;': "'", '&nbsp;': ' ' }
const plain = (html) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:quot|amp|lt|gt|nbsp|#39);/g, (e) => ENTITIES[e])
    .replace(/&#x?[0-9a-f]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** @returns {Array<{id: number, title: string, summary: string}>} newest first */
export function parseList(html) {
  const found = [...html.matchAll(/<li PostId="(\d+)">[\s\S]*?<p>([\s\S]*?)<\/p>/g)].map(([, id, title]) => ({ id: Number(id), title: plain(title), summary: '' }))
  if (!found.length) throw new Error('Yallakora news: the page layout is not what we read; no stories found.')
  return found
}

function articleData(html, id) {
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(json)
      if (data['@type'] === 'NewsArticle' && data.datePublished) return data
    } catch {
      // Another block on the page; the one we want is checked for below.
    }
  }
  throw new Error(`Yallakora article ${id}: the page layout is not what we read; no article data found.`)
}

export function parseArticle(html, id) {
  const data = articleData(html, id)
  const from = html.indexOf('class="ArticleDetails')
  const body = from < 0 ? '' : html.slice(html.indexOf('>', from) + 1).split(AFTER_THE_STORY)[0]
  return {
    id,
    title: plain(data.headline ?? ''),
    summary: plain(data.description ?? ''),
    body: plain(`${body}>`).replace(/>$/, '').trim().slice(0, MAX_BODY_CHARS),
    tags: String(data.keywords ?? '').split(',').map((t) => t.trim()).filter(Boolean),
    publishedAt: new Date(data.datePublished).toISOString(),
  }
}

export function yallakoraReader({ fetchFn = fetch } = {}) {
  const page = async (url) => {
    const res = await fetchFn(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
    return res.text()
  }
  return {
    list: async () => parseList(await page(LIST)),
    article: async (id) => parseArticle(await page(`https://www.yallakora.com/egyptian-league/3031/news/${id}/x`), id),
  }
}
