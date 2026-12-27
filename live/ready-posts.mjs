/** Sends posts that are already built: each `{id, kind, source, caption, fixture}`, where `fixture` is what an alert calls it. */

import { putUp } from './actions.mjs'

export async function postReady({ posts, deps }) {
  const alert = { once: async (_key, text) => deps.notify({ text }) }
  for (const { id, kind, source, caption, fixture } of posts) {
    await putUp({ id, source, caption, details: { kind }, fixture, deps, alert })
  }
}
