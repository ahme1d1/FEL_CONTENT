/**
 * Where a live job's work goes: the page, the ledger branch and Telegram, or, for a rehearsal, a folder
 * and the console. The match watcher and the bonus post share them.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { notify } from '../publish/notify.mjs'
import { amendCaption, publishPhotoNow } from '../publish/platforms/fb-now.mjs'
import { openLedgerStore } from './ledger-store.mjs'

export const DEFAULT_STATE_DIR = resolve('..', 'fel-live-state')

export const log = (line) => console.log(`${new Date().toISOString()} ${line}`)

/** Same shape as the real ones; the ledger lives in memory and the posts are only printed. */
export function dryRunOutputs(out) {
  const book = []
  if (out) mkdirSync(out, { recursive: true })
  return {
    ledger: { read: () => book, append: (r) => { book.push(r) }, save: async () => {}, syncMain: async () => {} },
    publish: async ({ id, caption, image }) => {
      if (out) writeFileSync(join(out, `${id}.jpg`), image)
      log(`WOULD POST ${id}\n${caption}`)
      return { postId: `DRYRUN_${book.length}`, remoteId: `DRYRUN_${book.length}` }
    },
    amend: async ({ postId, caption }) => log(`WOULD CHANGE ${postId}\n${caption}`),
    notify: async ({ text }) => log(`WOULD ALERT ${text}`),
  }
}

export function realOutputs(stateDir = DEFAULT_STATE_DIR) {
  const pageId = process.env.FB_PAGE_ID
  if (!pageId) throw new Error('Missing required environment: FB_PAGE_ID.')
  const token = readFileSync(0, 'utf8').trim()
  if (!token) throw new Error('No Page access token on stdin.')
  return {
    ledger: openLedgerStore({ repoDir: process.cwd(), stateDir }),
    publish: ({ caption, image }) => publishPhotoNow({ token, pageId, caption, image }),
    amend: ({ postId, caption }) => amendCaption({ token, postId, caption }),
    notify,
  }
}
