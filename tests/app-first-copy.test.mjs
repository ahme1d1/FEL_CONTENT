import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { CALENDAR, appLinksText } from '../build/author/plan.mjs'
import { renderCardHtml } from '../build/cards-v2/templates/index.mjs'

// Owner calls from the GW12 review (2026-12-17): push the app, not the website; «الفورمة» is not
// understood, say «متوسط نقطه»; times are 12-hour with English AM/PM.

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const TEMPLATES = JSON.parse(read('../build/author/caption-templates.json'))
const ctx = { crest: (c) => `crest:${c}`, photo: (u) => `photo:${u}`, appShot: (n) => `app:${n}`, cutout: () => null, full: () => null, shirt: () => null }

test('captions that ask people to play carry both store links, not the website', () => {
  for (const kind of ['buildUp', 'joinApp']) {
    for (const t of TEMPLATES.kinds[kind].facebook) {
      assert.match(t, /\{app\}/, `${kind}: ${t}`)
      assert.doesNotMatch(t, /fantasyeg\.com/, `${kind}: ${t}`)
    }
  }
  const text = appLinksText(CALENDAR.appLinks)
  assert.match(text, /play\.google\.com\/store\/apps\/details\?id=com\.fantasyeg\.app/)
  assert.match(text, /apps\.apple\.com\/app\/id6830727446/)
})

test('the one Facebook link on the build-up points at the app store', () => {
  assert.equal(CALENDAR.link, CALENDAR.appLinks.android)
})

test('no card footer or button sends people to the website', () => {
  const html = renderCardHtml('V2_JOIN_APP', {}, ctx)
  assert.doesNotMatch(html, /fantasyeg\.com/)
  assert.match(html, /Google Play/)
  assert.match(html, /App Store/)
  assert.match(html, /app:squad\.jpg/)
})

test('no template or caption says «الفورمة»', () => {
  const sources = [
    read('../build/author/caption-templates.json'),
    read('../build/cards-v2/templates/tips.mjs'),
    read('../build/cards-v2/templates/round.mjs'),
    read('../build/author/cards-v2-engage.mjs'),
  ]
  for (const src of sources) assert.doesNotMatch(src, /فورمة/)
})

test('no card template prints a period word next to a time', () => {
  const dir = new URL('../build/cards-v2/templates/', import.meta.url)
  for (const f of readdirSync(dir, { recursive: true }).filter((name) => name.endsWith('.mjs'))) {
    assert.doesNotMatch(read(`../build/cards-v2/templates/${f}`), /العصر|بالليل|الضهر|الصبح/, f)
  }
})
