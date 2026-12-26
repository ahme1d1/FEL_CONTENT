/** The round's winner: a prize-giving in his own club's colours. The shirt he wins, his name and his points, and his team on the grass. */


import { GOLD, clubKit } from '../kits.mjs'
import { shirt } from './parts.mjs'
/** The winner's own club, all over the card. A white shirt needs a red ground behind it, or it disappears. */
export function dress(code) {
  const k = clubKit(code)
if (k.pattern !== 'hoops') return { ground: k, shirt: k, paper: ['#FFFFFF', GOLD.ground, k.pop, k.trim] }
  return { ground: { ...k, ground: k.trim, ink: '#FFFFFF', deep: '#A00015', pop: '#FFFFFF', trim: '#FFFFFF', pattern: 'plain', hem: ['#A00015', '#FFFFFF'] }, shirt: { ...k, ground: '#FFFFFF' } }
}
/** Gold where gold shows; the club's own ink on yellow, orange and other bright grounds. */
const BRIGHT = ['#E6C619', '#EF7A12', '#E8502F', '#E2B414', '#E67A1C']
export const golden = (ground) => (BRIGHT.includes(ground.ground) ? ground.ink : GOLD.ground)
