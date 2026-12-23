/**
 * Putting a picture on the Page this minute.
 *
 * Every other card is handed to Meta's scheduler, which wants ten minutes' notice and fetches the
 * image from Pages. A goal can wait for neither, so its bytes are uploaded here and published at once.
 *
 * NEVER RETRIED. The scheduler's calls are safe to repeat because the ledger closes them; this one is
 * not, since a dropped socket may have posted. An error carries `refused: true` only when Facebook
 * answered no, which is the one case where nothing can be on the page.
 */

const GRAPH = 'https://graph.facebook.com/v21.0'
const UPLOAD_TIMEOUT_MS = 60_000

async function post({ fetchFn, token, path, fields }) {
  const body = new FormData()
  for (const [name, value] of Object.entries({ ...fields, access_token: token })) {
    if (value instanceof Blob) body.append(name, value, 'card.jpg')
    else body.append(name, value)
  }
  const res = await fetchFn(`${GRAPH}${path}`, { method: 'POST', body, signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = json?.error?.message ?? `HTTP ${res.status}`
    throw Object.assign(new Error(`POST ${path} failed: ${detail}`), { refused: res.status < 500 })
  }
  return json
}

function requireCaption(caption) {
  if (typeof caption !== 'string' || !caption.trim()) throw new Error('A live post needs a caption; Facebook would publish it wordless.')
}

/** @returns {Promise<{postId: string, remoteId: string}>} the full id for edits, the bare one for insights */
export async function publishPhotoNow({ fetchFn = fetch, token, pageId, caption, image }) {
  requireCaption(caption)
  const fields = { message: caption, published: 'true', source: new Blob([image], { type: 'image/jpeg' }) }
  const json = await post({ fetchFn, token, path: `/${pageId}/photos`, fields })
  const postId = json.post_id ?? json.id
  if (!postId) throw new Error('Facebook accepted the picture but returned no id.')
  return { postId: String(postId), remoteId: String(postId).split('_').pop() }
}

/** Replaces the words of a post that is already up. The picture cannot be changed. */
export async function amendCaption({ fetchFn = fetch, token, postId, caption }) {
  requireCaption(caption)
  await post({ fetchFn, token, path: `/${postId}`, fields: { message: caption } })
}
