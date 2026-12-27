import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { APP } from '../build/cards-v2/app-colours.mjs'
import { CLUB_KITS, GOLD, NAVY, NIGHT, clubKit } from '../build/cards-v2/kits.mjs'
import { boardSteps } from '../build/cards-v2/templates/round-three.mjs'
import { logo } from '../build/cards-v2/theme.mjs'

const ROOT = new URL('../build/cards-v2/', import.meta.url)
const cardCode = ['kits.mjs', 'theme.mjs', ...readdirSync(new URL('templates/', ROOT), { recursive: true }).filter((f) => f.endsWith('.mjs')).map((f) => `templates/${f}`)]
/** Shades that belong in app-colours.mjs alone, and the navies the cards once made up for themselves. */
const ELSEWHERE = ['#F4B52E', '#DB9A14', '#CF9114', '#FFD24A', '#0B1634', '#071026', '#13274F', '#0B1935', '#0F1C38', '#0B1426', '#1B2C57', '#20386A', '#1D3A78', '#1D2C4F']

test('the page wears the app’s night ground and the gold the owner chose', () => {
  assert.equal(APP.bg, '#0B1420')
  assert.equal(APP.gold, '#F4B52E')
  assert.deepEqual([NIGHT.ground, NAVY.ground, GOLD.ground], [APP.bg, APP.bg, APP.gold])
  assert.match(logo(80), new RegExp(APP.gold))
})

test('no card writes a navy or a gold of its own', () => {
  for (const file of cardCode) {
    const code = readFileSync(new URL(file, ROOT), 'utf8').toUpperCase()
    assert.deepEqual(ELSEWHERE.filter((hex) => code.includes(hex)), [], file)
  }
})

test('the bottom strip and an unknown club stand out from the night ground', () => {
  assert.notEqual(NIGHT.hem[0], NIGHT.ground)
  assert.notEqual(NAVY.hem[0], NAVY.ground)
  assert.notEqual(clubKit('NEW').ground, NIGHT.ground)
})

test('clubs keep their own shirts', () => {
  assert.equal(CLUB_KITS.AHL.ground, '#C8102E')
  assert.equal(CLUB_KITS.PYR.ground, '#1F2853')
})

test('the two waiting under the podium stand apart from the bottom strip', () => {
  const rows = [1, 2, 3, 4, 5].map((rank) => ({ rank, team: `فريق ${rank}`, manager: `مدرب ${rank}`, points: 700 - rank }))
  const html = boardSteps({ label: 'لحد 12 جولة', rows })
  const waiting = [...html.matchAll(/data-row="waiting" style="[^"]*background:(#[0-9A-F]{6})/g)].map((m) => m[1])
  assert.equal(waiting.length, 2)
  for (const ground of waiting) assert.ok(![NIGHT.hem[0], NIGHT.ground].includes(ground), ground)
})
