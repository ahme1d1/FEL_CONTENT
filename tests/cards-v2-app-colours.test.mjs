import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { APP } from '../build/cards-v2/app-colours.mjs'
import { CLUB_KITS, GOLD, NAVY, NIGHT, clubKit } from '../build/cards-v2/kits.mjs'
import { logo } from '../build/cards-v2/theme.mjs'

const ROOT = new URL('../build/cards-v2/', import.meta.url)
const cardCode = ['kits.mjs', 'theme.mjs', ...readdirSync(new URL('templates/', ROOT), { recursive: true }).filter((f) => f.endsWith('.mjs')).map((f) => `templates/${f}`)]
/** The navy, gold and yellow the cards once made up for themselves. */
const MADE_UP = ['#F4B52E', '#DB9A14', '#CF9114', '#FFD24A', '#0B1634', '#071026', '#13274F', '#0B1935', '#0F1C38', '#0B1426', '#1B2C57', '#20386A', '#1D3A78', '#1D2C4F']

test('the page wears the app: its night ground and its gold', () => {
  assert.equal(APP.bg, '#0B1420')
  assert.equal(APP.gold, '#E7B249')
  assert.deepEqual([NIGHT.ground, NAVY.ground, GOLD.ground], [APP.bg, APP.bg, APP.gold])
  assert.match(logo(80), new RegExp(APP.gold))
})

test('no card brings back a navy or a gold of its own', () => {
  for (const file of cardCode) {
    const code = readFileSync(new URL(file, ROOT), 'utf8').toUpperCase()
    assert.deepEqual(MADE_UP.filter((hex) => code.includes(hex)), [], file)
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
