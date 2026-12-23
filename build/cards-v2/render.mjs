#!/usr/bin/env node
/**
 * The v2 card renderer: `node build/cards-v2/render.mjs jobs.json outDir`.
 *
 * Each job is `{file, card, data}`. The template's HTML goes into one Chromium page with Alexandria
 * and the club crests inlined as data URLs, so a render needs no network and no other checkout's
 * files, and it is screenshotted at 2× like FEL_WEBSITE's tool (render-manifest scales to 1080).
 *
 * Playwright is borrowed from the FEL_WEBSITE checkout that author.yml already installs it into;
 * FEL_CONTENT keeps its zero-dependency rule.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderCardHtml } from './templates/index.mjs'
import { FEED } from './theme.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const WEBSITE = process.env.FEL_WEBSITE_DIR ?? resolve(HERE, '../../../FEL_WEBSITE')
const SCALE = 2
const JPEG_QUALITY = 92
const WEIGHTS = { 400: 'Regular', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' }

const b64 = (path) => readFileSync(path).toString('base64')

const fontFaces = () =>
  Object.entries(WEIGHTS)
    .map(([weight, name]) => {
      const data = b64(join(HERE, `assets/fonts/Alexandria_${weight}${name}.ttf`))
      return `@font-face{font-family:Alexandria;font-weight:${weight};src:url(data:font/ttf;base64,${data}) format('truetype')}`
    })
    .join('')

/**
 * A club with no crest file (say, a newly promoted side) gets a neutral disc and a warning. A missing
 * logo must cost that logo, not the gameweek: a throw here fails the whole render, and with it every
 * post in the manifest. Copy the PNG from FEL_API/public/assets/crests to fix it for good.
 */
const NO_CREST = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#263751"/></svg>',
).toString('base64')}`

/** A club's picture from one of the asset folders, inlined once; `missing` is what a club without one gets. */
function clubPicture(folder, missing, instead) {
  const cache = new Map()
  return (code) => {
    if (!cache.has(code)) {
      try {
        if (!/^[A-Z0-9]{2,5}$/.test(String(code))) throw new Error('not a club code')
        cache.set(code, `data:image/png;base64,${b64(join(HERE, `assets/${folder}/${code}.png`))}`)
      } catch {
        console.warn(`  ! no picture for club "${code}" in build/cards-v2/assets/${folder}; ${instead}`)
        cache.set(code, missing)
      }
    }
    return cache.get(code)
  }
}

const crest = clubPicture('crests', NO_CREST, 'drawing a plain disc')
/** The kits the app shows, from FEL_API/public/assets/shirts. */
const shirt = clubPicture('shirts', null, 'its badge is drawn instead')

/** An app screenshot from assets/app, inlined. Names are fixed by the templates, never by data. */
const appShot = (name) => {
  if (!/^[a-z-]+\.jpg$/.test(name)) throw new Error(`not an app screenshot name: ${name}`)
  return `data:image/jpeg;base64,${b64(join(HERE, 'assets/app', name))}`
}

/** A job's whole page: fonts, a reset, and the card. 800 is the heaviest weight a card uses. */
export function pageHtml(job, faces = fontFaces()) {
  const card = renderCardHtml(job.card, job.data, { crest, shirt, photo: (url) => url, appShot })
  return `<!doctype html><html><head><meta charset="utf-8"><style>${faces}*{margin:0;padding:0;box-sizing:border-box}body{background:#0B1420}</style></head><body>${card}</body></html>`
}

/**
 * A browser that stays open. A manifest render draws a list and leaves; the live watcher draws a card
 * whenever a goal goes in, and cannot spend its first seconds starting Chromium each time.
 *
 * @returns {Promise<{draw: (job: {card: string, data: object}, type?: 'png'|'jpeg') => Promise<Buffer>, close: () => Promise<void>}>}
 */
export async function createRenderer() {
  const { chromium } = await import(join(WEBSITE, 'node_modules/@playwright/test/index.mjs'))
  const browser = await chromium.launch()
  const faces = fontFaces()
  const page = await browser.newPage({ viewport: { width: FEED.w, height: FEED.h }, deviceScaleFactor: SCALE })
  return {
    draw: async (job, type = 'png') => {
      await page.setContent(pageHtml(job, faces), { waitUntil: 'load' })
      await page.evaluate(() => document.fonts.ready)
      const ok = await page.evaluate(() => document.fonts.check('800 40px Alexandria'))
      if (!ok) throw new Error(`Alexandria did not load for ${job.card}; refusing to ship a fallback font.`)
      const card = page.locator('body > div').first()
      return card.screenshot({ type, ...(type === 'jpeg' ? { quality: JPEG_QUALITY } : {}) })
    },
    close: () => browser.close(),
  }
}

async function main() {
  const [jobsPath, outDir] = process.argv.slice(2)
  if (!jobsPath || !outDir) throw new Error('usage: render.mjs <jobs.json> <outDir>')
  const jobs = JSON.parse(readFileSync(jobsPath, 'utf8'))

  const renderer = await createRenderer()
  try {
    for (const job of jobs) {
      writeFileSync(join(outDir, job.file), await renderer.draw(job))
      console.log(`  v2 ${job.card} -> ${job.file}`)
    }
  } finally {
    await renderer.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message)
    process.exit(1)
  })
}
