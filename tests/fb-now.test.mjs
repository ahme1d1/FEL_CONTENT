import { test } from 'node:test'
import assert from 'node:assert/strict'
import { amendCaption, publishPhotoNow } from '../publish/platforms/fb-now.mjs'

const reply = (body, ok = true, status = 200) => ({ ok, status, json: async () => body })
const send = (fetchFn, over = {}) =>
  publishPhotoNow({ fetchFn, token: 'T0KEN', pageId: '77', caption: 'جوووول ⚽', image: Buffer.from('jpeg-bytes'), ...over })

test('the picture itself is uploaded and published at once', async () => {
  let call
  const result = await send(async (url, init) => { call = { url, init }; return reply({ id: '5', post_id: '77_900' }) })
  assert.match(call.url, /\/77\/photos$/)
  assert.equal(call.init.body.get('message'), 'جوووول ⚽')
  assert.equal(call.init.body.get('published'), 'true')
  assert.equal(await call.init.body.get('source').text(), 'jpeg-bytes')
  // The bare id is what insights.mjs matches on; the full one is what an edit needs.
  assert.deepEqual(result, { postId: '77_900', remoteId: '900' })
})

test('the token travels in the body, never in the address', async () => {
  let call
  await send(async (url, init) => { call = { url, init }; return reply({ id: '5', post_id: '77_900' }) })
  assert.ok(!call.url.includes('T0KEN'))
  assert.equal(call.init.body.get('access_token'), 'T0KEN')
})

// A dropped socket may have posted. Sending it again could put the goal up twice.
test('an upload is never retried', async () => {
  let calls = 0
  const dead = async () => { calls += 1; throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } }) }
  await assert.rejects(() => send(dead), (err) => err.refused !== true)
  assert.equal(calls, 1)
})

test('a refusal says what Facebook said, and is marked as a definite no', async () => {
  const no = async () => reply({ error: { message: 'Bad token' } }, false, 400)
  await assert.rejects(() => send(no), (err) => /Bad token/.test(err.message) && err.refused === true)
})

test('a reply with no post id is an error', async () => {
  await assert.rejects(() => send(async () => reply({})), /no id/)
})

test('a wordless post is refused before anything is sent', async () => {
  let calls = 0
  await assert.rejects(() => send(async () => { calls += 1; return reply({}) }, { caption: ' ' }), /caption/)
  assert.equal(calls, 0)
})

test('a caption is amended on the post it belongs to', async () => {
  let call
  await amendCaption({ fetchFn: async (url, init) => { call = { url, init }; return reply({ success: true }) }, token: 'T', postId: '77_900', caption: 'الهدف اتلغى ❌' })
  assert.match(call.url, /\/77_900$/)
  assert.equal(call.init.body.get('message'), 'الهدف اتلغى ❌')
})
