/**
 * Every v2 card, by key. A key here is what a source's `card` names and what render-plan passes on.
 *
 * `ctx` is how a template reaches anything that is not data: `ctx.crest(code)` returns an image
 * URL for a club code, and `ctx.photo(url)` one for a player photo. The renderer provides inlined
 * data URLs; tests provide stubs. Templates never touch the disk or the network.
 */

import { matchday, results } from './fixtures.mjs'

export const V2_CARDS = {
  V2_MATCHDAY: matchday,
  V2_RESULTS: results,
}

export function renderCardHtml(card, data, ctx) {
  const template = V2_CARDS[card]
  if (!template) throw new Error(`No v2 template for "${card}". Known: ${Object.keys(V2_CARDS).join(', ')}.`)
  return template(data, ctx)
}
