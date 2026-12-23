import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findPlayer } from '../live/players.mjs'

const players = [
  { id: 1, name: 'علي سليمان', club: 'MAS', pos: 'FWD' },
  { id: 2, name: 'علي سليمان', club: 'GON', pos: 'DEF' },
  { id: 3, name: 'أحمد مصطفى زيزو', club: 'AHL', pos: 'MID' },
  { id: 4, name: 'محمود الونش', club: 'ZAM', pos: 'DEF' },
  { id: 5, name: 'محمد أحمد', club: 'TLG', pos: 'MID' },
  { id: 6, name: 'محمد أحمد سيد', club: 'TLG', pos: 'FWD' },
]

test('a scorer is matched by name inside his own club', () => {
  assert.equal(findPlayer(players, { club: 'MAS', name: 'علي سليمان' }).id, 1)
})

test('hamza, taa marbuta and spacing do not hide a match', () => {
  assert.equal(findPlayer(players, { club: 'AHL', name: 'احمد  مصطفي زيزو' }).id, 3)
})

test('a longer spelling of the same name still matches when only one player fits', () => {
  assert.equal(findPlayer(players, { club: 'ZAM', name: 'محمود حمدي الونش' }).id, 4)
})

// Points and a face come from this match, so a guess between two men is worse than no match.
test('two possible players is no match', () => {
  assert.equal(findPlayer(players, { club: 'TLG', name: 'محمد أحمد سيد علي' }), null)
})

test('one shared word is not enough', () => {
  assert.equal(findPlayer(players, { club: 'ZAM', name: 'محمود بنتايك' }), null)
})

// Yallakora writes «عبد الله الزياني» and «حامد عبدالله» for our «عبد الله زياني» and «حامد عبد الله».
test('«ال» on a family name and a joined «عبدالله» do not hide a match', () => {
  const squad = [{ id: 7, name: 'عبد الله زياني', club: 'MAS', pos: 'MID' }, { id: 8, name: 'حامد عبد الله', club: 'ENP', pos: 'FWD' }]
  assert.equal(findPlayer(squad, { club: 'MAS', name: 'عبد الله الزياني' }).id, 7)
  assert.equal(findPlayer(squad, { club: 'ENP', name: 'حامد عبدالله' }).id, 8)
})

// El Mokawloon's red card in GW11: FilGoal writes «تيام» and our squad «ثيام».
test('a foreign name written with ث on one side and ت on the other is one man', () => {
  const squad = [{ id: 1, club: 'MOK', name: 'إدريسا ثيام' }, { id: 2, club: 'MOK', name: 'إدريسا نداي' }]
  assert.equal(findPlayer(squad, { club: 'MOK', name: 'إدريسا تيام' })?.id, 1)
})
