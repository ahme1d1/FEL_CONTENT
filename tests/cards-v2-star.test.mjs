import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickStar } from '../build/cards-v2/templates/star.mjs'

const men = [['الشيبي', 72], ['حافظ', 33], ['زيكو', 27], ['عاطف', 2]].map(([name, sel]) => ({ name, sel, photo: name }))
const hasPhoto = () => true
const large = (...names) => (photo) => names.includes(photo)
const pick = (recent, hasLarge) => pickStar(men, { recent, hasPhoto, hasLarge }).name

test('a starter with a large photo stands before a better-known one with a small photo', () => {
  assert.equal(pick([], large('حافظ', 'زيكو')), 'حافظ')
})

test('the men with large photos take turns', () => {
  const both = large('حافظ', 'زيكو')
  assert.equal(pick(['حافظ'], both), 'زيكو')
  assert.equal(pick(['حافظ', 'زيكو'], both), 'حافظ')
  assert.equal(pick(['حافظ', 'الشيبي'], both), 'زيكو', 'a small-photo star in between does not cut the turn short')
})

test('one man alone with a large photo does not stand twice in a row', () => {
  assert.equal(pick(['زيكو'], large('زيكو')), 'الشيبي')
  assert.equal(pick(['زيكو', 'الشيبي'], large('زيكو')), 'زيكو')
})

test('with no large photo among the starters, the best-known goes first as before', () => {
  assert.equal(pick([], large()), 'الشيبي')
  assert.equal(pick(['الشيبي'], undefined), 'حافظ')
})

test('nobody with a photo means no star', () => {
  assert.equal(pickStar(men, { hasPhoto: () => false, hasLarge: large('حافظ') }), null)
})
