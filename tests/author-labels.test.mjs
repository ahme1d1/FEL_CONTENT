import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deadlineCardPhrase, deadlinePhrase, gameweekLabel, kickoffTime, slotClock } from '../build/author/labels.mjs'

test('a gameweek is named the way the card designs name it', () => {
  assert.equal(gameweekLabel(1), 'الجولة الأولى')
  assert.equal(gameweekLabel(3), 'الجولة التالتة')
  assert.equal(gameweekLabel(10), 'الجولة العاشرة')
})

test('past ten the label falls back to a digit, as the app already writes it', () => {
  assert.equal(gameweekLabel(11), 'الجولة 11')
  assert.equal(gameweekLabel(19), 'الجولة 19')
})

// Owner call 2026-12-17: every time people see is 12-hour with English AM/PM. Never 17:00, never
// a period word (العصر, بالليل…).
test('a kickoff is written 12-hour with English AM/PM', () => {
  assert.equal(kickoffTime('2026-09-07T14:00:00.000Z'), '5:00 PM') // 17:00 Cairo
  assert.equal(kickoffTime('2026-09-07T17:00:00.000Z'), '8:00 PM') // 20:00 Cairo
  assert.equal(kickoffTime('2026-09-07T16:30:00.000Z'), '7:30 PM')
})

test('noon is 12 PM, midnight is 12 AM, and the small hours are AM', () => {
  assert.equal(kickoffTime('2026-09-07T09:00:00.000Z'), '12:00 PM') // 12:00 Cairo
  assert.equal(kickoffTime('2026-09-06T21:00:00.000Z'), '12:00 AM') // 00:00 Cairo
  assert.equal(kickoffTime('2026-09-06T21:30:00.000Z'), '12:30 AM') // UTC+3 in September
  assert.equal(kickoffTime('2026-09-07T07:00:00.000Z'), '10:00 AM')
})

test('a slot written in 24-hour config prints 12-hour', () => {
  assert.equal(slotClock('22:30'), '10:30 PM')
  assert.equal(slotClock('12:00'), '12:00 PM')
})

const LRM = '\u200E'

// Every deadline this season is 16:00 Cairo, one hour before a 17:00 first kickoff.
test('a caption deadline is the day and the 12-hour time, held left-to-right', () => {
  assert.equal(deadlinePhrase('2026-09-07T13:00:00Z'), `الاتنين ${LRM}4:00 PM${LRM}`) // Mon 7 Sep
  assert.equal(deadlinePhrase('2026-08-26T13:00:00Z'), `الأربع ${LRM}4:00 PM${LRM}`) // Wed 26 Aug
  assert.equal(deadlinePhrase('2026-09-07T13:30:00Z'), `الاتنين ${LRM}4:30 PM${LRM}`)
})

test('a card deadline carries no direction marks, because the card lays the text out', () => {
  assert.equal(deadlineCardPhrase('2026-09-07T13:00:00Z'), 'الاتنين 4:00 PM')
})

test('the clock follows Cairo across the October change, not UTC', () => {
  assert.equal(deadlineCardPhrase('2026-11-23T14:00:00Z'), 'الاتنين 4:00 PM') // UTC+2 by then
})

test('no shown time carries a period word', () => {
  for (const iso of ['2026-09-07T06:00:00Z', '2026-09-07T10:00:00Z', '2026-09-07T14:00:00Z', '2026-09-07T19:00:00Z']) {
    assert.doesNotMatch(deadlinePhrase(iso), /العصر|بالليل|الضهر|الصبح|مساء|صباح/)
  }
})

// Arabic counts 3 to 10 with the plural and 11 upward with the singular: «بعد 11 جولة», never
// «بعد 11 جولات», which every caption and card carried from round 12 on.
test('a round count takes the singular from eleven upward', async () => {
  const { roundCount } = await import('../build/author/labels.mjs')
  assert.deepEqual([1, 2, 3, 10, 11, 19].map(roundCount), ['جولة', 'جولتين', '3 جولات', '10 جولات', '11 جولة', '19 جولة'])
})
