#!/usr/bin/env node
/**
 * The v2 card renderer: `node build/cards-v2/render.mjs jobs.json outDir`.
 *
 * Each job is `{file, card, data}`. The template's HTML goes into one Chromium page with the fonts,
 * the club crests and the players' cut-outs inlined as data URLs. The one thing it may fetch is the photo
 * of a man with no cut-out, from our own API. A card comes out 1638 wide: Facebook keeps 1638x2048 and shrinks anything
 * larger with a filter of its own (measured on the page's own posts, 2026-12-26).
 *
 * Playwright is borrowed from the FEL_WEBSITE checkout that author.yml already installs it into;
 * FEL_CONTENT keeps its zero-dependency rule.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cutoutPath } from './cutouts.mjs'
import { renderCardHtml } from './templates/index.mjs'
import { FEED, FIT_SCRIPT } from './theme.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const WEBSITE = process.env.FEL_WEBSITE_DIR ?? resolve(HERE, '../../../FEL_WEBSITE')
/** What Facebook keeps of a 4:5 picture. */
export const OUTPUT_WIDTH = 1638
const SCALE = OUTPUT_WIDTH / FEED.w
const JPEG_QUALITY = 98
const PHOTO_ORIGIN = 'https://api.fantasyeg.com'
const WEIGHTS = { 400: 'Regular', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' }

const b64 = (path) => readFileSync(path).toString('base64')

const fontFaces = () =>
  Object.entries(WEIGHTS)
    .map(([weight, name]) => {
      const data = b64(join(HERE, `assets/fonts/Alexandria_${weight}${name}.ttf`))
      return `@font-face{font-family:Alexandria;font-weight:${weight};src:url(data:font/ttf;base64,${data}) format('truetype')}`
    })
    .concat(`@font-face{font-family:Lalezar;font-weight:400;src:url(data:font/ttf;base64,${b64(join(HERE, 'assets/fonts/Lalezar.ttf'))}) format('truetype')}`)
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
/**
 * The kits the app shows (FEL_API/public/assets/shirts, 88x109), redrawn at 292 tall with the shadow cut
 * away: the originals blurred on a pitch. A new club's shirt needs the same treatment.
 */
const shirt = clubPicture('shirts', null, 'its badge is drawn instead')

/**
 * A player with no background, by the id in his photo's address, or null: the template then hangs his
 * club's shirt instead. Made on the owner's Mac from the full-size originals, so a new signing has none
 * until the next batch.
 */
function playerPicture(folder) {
  const cache = new Map()
  return (photo) => {
    if (!cache.has(photo)) {
      const path = cutoutPath(photo, folder)
      cache.set(photo, path ? `data:image/webp;base64,${b64(path)}` : null)
    }
    return cache.get(photo)
  }
}

const cutout = playerPicture('players')
/** Head to waist at full size, for the clubs whose own studio photos we have. */
const full = playerPicture('players-full')
/** The same for a man whose picture is cut on his right: he can only stand at a card's left edge, as in the line-up. */
const side = playerPicture('players-side')

/** An app screenshot from assets/app, inlined. Names are fixed by the templates, never by data. */
const appShot = (name) => {
  if (!/^[a-z-]+\.jpg$/.test(name)) throw new Error(`not an app screenshot name: ${name}`)
  return `data:image/jpeg;base64,${b64(join(HERE, 'assets/app', name))}`
}

/** A job's whole page: fonts, a reset, and the card. 800 is the heaviest weight a card uses. */
export function pageHtml(job, faces = fontFaces()) {
  const card = renderCardHtml(job.card, job.data, { crest, shirt, photo: (url) => url, cutout, full, side, appShot })
  return `<!doctype html><html><head><meta charset="utf-8"><style>${faces}*{margin:0;padding:0;box-sizing:border-box}body{background:#0B1420}</style></head><body>${card}</body></html>`
}

/** Words that ended up outside the card: worth a line in the log, never a reason to lose a post. */
const SPILLS = () => {
  const root = document.querySelector('body > div').getBoundingClientRect()
  const isOut = (r) => r.width > 0 && (r.left < root.left - 1 || r.right > root.right + 1 || r.bottom > root.bottom + 1)
  return [...document.querySelectorAll('[data-fit],span,text')]
    .filter((el) => el.textContent.trim() && isOut(el.getBoundingClientRect()))
    .map((el) => el.textContent.replace(/\s+/g, ' ').trim().slice(0, 24))
}

/**
 * A browser that stays open. A manifest render draws a list and leaves; the live watcher draws a card
 * whenever a goal goes in, and cannot spend its first seconds starting Chromium each time.
 *
 * @returns {Promise<{draw: (job: {card: string, data: object}, type?: 'png'|'jpeg') => Promise<Buffer>, close: () => Promise<void>}>}
 */
export async function createRenderer() {
  const { chromium } = await import(join(WEBSITE, 'node_modules/@playwright/test/index.mjs'))
  // The job's environment holds the Page token, and the browser has no use for it.
  const browser = await chromium.launch({ env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '' } })
  const faces = fontFaces()
  const page = await browser.newPage({ viewport: { width: FEED.w, height: FEED.h }, deviceScaleFactor: SCALE })
  // Everything is inlined but the photo of a man with no cut-out, and that comes from our own API only.
  await page.route(/^https?:/, (route) => (new URL(route.request().url()).origin === PHOTO_ORIGIN ? route.continue() : route.abort()))
  return {
    draw: async (job, type = 'png') => {
      await page.setContent(pageHtml(job, faces), { waitUntil: 'load' })
      // Asked for by name: a weight the card never uses is otherwise left unloaded and reads as missing.
      const failed = await page.evaluate(async () => {
        const loaded = await Promise.allSettled([...document.fonts].map((font) => font.load()))
        return loaded.filter((r) => r.status === 'rejected').length
      })
      if (failed) throw new Error(`${failed} font(s) did not load for ${job.card}; refusing to ship a fallback.`)
      await page.evaluate(FIT_SCRIPT)
      const spills = await page.evaluate(SPILLS)
      if (spills.length) console.warn(`  ! ${job.card}: text outside the card: ${spills.slice(0, 3).join(' | ')}`)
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
