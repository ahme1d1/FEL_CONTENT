import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withFaces } from '../build/author/faces.mjs'

const man = (id, name, club, sel, over = {}) => ({ id, name, club, clubShort: { AHL: 'الأهلي', ZAM: 'الزمالك' }[club], pos: 'MID', sel, newsStatus: 'AVAILABLE', photoUrl: `https://x/players/${id}.jpg?v=1`, ...over })
const PLAYERS = [
  man(1, 'مصطفى شوبير', 'AHL', 40, { pos: 'GK' }),
  man(9, 'أشرف بنشرقي', 'AHL', 59),
  man(6, 'أحمد زيزو', 'AHL', 47),
  man(13, 'محمود الونش', 'ZAM', 24, { newsStatus: 'INJURED' }),
  man(14, 'محمد شحاتة', 'ZAM', 20),
]
const source = (card, data) => ({ card, engine: 'v2', slug: 'x', data })

test('a match gets the most-owned fit outfield player of each club', () => {
  const out = withFaces(source('V2_MATCHDAY', { fixtures: [{ home: 'AHL', away: 'ZAM' }] }), PLAYERS)
  assert.match(out.data.fixtures[0].homePhoto, /players\/9\./)
  assert.match(out.data.fixtures[0].awayPhoto, /players\/14\./, 'the injured man does not advertise the match')
})

test('men on a pitch are found by name inside their own club, spelling aside', () => {
  const out = withFaces(source('V2_TEAM_OF_WEEK', { lines: [[{ name: 'احمد زيزو', club: 'AHL' }], [{ name: 'أحمد زيزو', club: 'ZAM' }]] }), PLAYERS)
  assert.match(out.data.lines[0][0].photo, /players\/6\./)
  assert.equal(out.data.lines[1][0].photo, null, 'a man of the same name at another club is not him')
})

test('rows without a photo get one, and a photo already there is kept', () => {
  const out = withFaces(source('V2_TOP_PLAYERS', { rows: [{ name: 'أشرف بنشرقي', club: 'AHL' }, { name: 'محمد شحاتة', club: 'ZAM', photo: 'mine' }] }), PLAYERS)
  assert.match(out.data.rows[0].photo, /players\/9\./)
  assert.equal(out.data.rows[1].photo, 'mine')
})

test('a card with no men on it, a v1 card and a card with no market come back as they were', () => {
  const table = source('V2_TABLE', { rows: [{ club: 'AHL', pts: 3 }] })
  assert.deepEqual(withFaces(table, PLAYERS), table)
  const v1 = { card: 'WINNER', texts: {} }
  assert.equal(withFaces(v1, PLAYERS), v1)
  const day = source('V2_MATCHDAY', { fixtures: [{ home: 'AHL', away: 'ZAM' }] })
  assert.deepEqual(withFaces(day, null), day)
})

test('nothing given to it is changed', () => {
  const day = source('V2_MATCHDAY', { fixtures: [{ home: 'AHL', away: 'ZAM' }] })
  const before = structuredClone(day)
  withFaces(day, PLAYERS)
  assert.deepEqual(day, before)
})
