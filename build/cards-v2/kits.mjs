/**
 * The kits. A card is a football shirt: its ground, ink and trim come from one of these. Club kits follow
 * the badge and the shirt the app shows; Fantasy EG's own take the app's colours (app-colours.mjs).
 */

import { APP } from './app-colours.mjs'

const NAVY_INK = APP.bg
const WHITE = '#FFFFFF'

const kit = (ground, ink, deep, { trim = ink, pop = APP.goldLight, pattern = 'plain', change = null } = {}) => ({ ground, ink, deep, trim, pop, pattern, change })

const BLACK = '#141518'

/**
 * Every club as its shirt looks in the app (assets/shirts): the cloth, the second colour, and how the two are cut.
 * hoops: lines across. stripes: all over. centre: down the middle. sleeves, yoke: dark at the top. hex, halves: tone on tone.
 */
export const CLUB_KITS = {
  AHL: kit('#C8102E', WHITE, '#8E0A20'),
  ZAM: kit('#FFFFFE', '#16181D', '#EDEEF0', { trim: '#D6001C', pop: '#D6001C', pattern: 'hoops' }),
  PYR: kit('#1F2853', WHITE, '#141A3A', { trim: '#8CC8F5', pop: '#8CC8F5', pattern: 'hex' }),
  // These four follow the badge and the shirt the players wear in their photos; the app's shirt picture differs.
  MAS: kit('#0B7A3E', WHITE, '#07552B'),
  ITT: kit('#0F9440', WHITE, '#0A6A2D'),
  ABQ: kit('#E8502F', WHITE, '#B5361A', { pop: '#FFE27A' }),
  ASY: kit('#B3222B', WHITE, '#7E151C', { trim: BLACK, pattern: 'halves' }),
  CRA: kit('#A3181C', WHITE, '#6E0D10', { trim: '#E9B53C', pop: '#F3C95B' }),
  ENP: kit('#123C78', WHITE, '#0A2550', { trim: '#0A1B3E' }),
  GHZ: kit('#1159D6', WHITE, '#0B3D9A', { trim: BLACK }),
  GON: kit('#1A1B1E', WHITE, '#000000', { trim: '#F0852A', pop: '#F9A23C' }),
  MOD: kit('#0B7F43', WHITE, '#07562D', { trim: '#F47A20', pop: '#FFB02E' }),
  MOK: kit('#E6C619', BLACK, '#C7A90C', { trim: BLACK, pop: BLACK, pattern: 'ribbon' }),
  WDY: kit('#E6C619', BLACK, '#C7A90C', { trim: BLACK, pop: BLACK, pattern: 'sleeves' }),
  NBE: kit('#EF7A12', WHITE, '#17633A', { trim: '#17633A', pop: '#FFF0A8' }),
  PTJ: kit('#20306F', WHITE, '#141E49', { trim: '#C4171F', pop: '#F2D22E', pattern: 'centre' }),
  QAN: kit('#3E86DA', WHITE, '#245FA6', { pop: '#FFF0A8' }),
  SMC: kit('#1B2A8C', WHITE, '#111B5E'),
  TLG: kit('#BB181C', WHITE, '#810D10', { trim: BLACK, pattern: 'yoke' }),
  ZED: kit('#0E6B50', WHITE, '#084636', { trim: BLACK }),
  HRS: kit('#B3151B', WHITE, '#7A0C10'),
  ISM: kit('#E2B414', '#0B2F7A', '#BF940A', { pop: '#0B2F7A' }),
  KHI: kit('#E6C619', BLACK, '#C7A90C', { trim: BLACK, pop: BLACK, pattern: 'sleeves' }),
  PHC: kit('#E67A1C', WHITE, '#B0560C', { pop: '#FFF0A8' }),
}

/** What the top line is written in: on dark sleeves or shoulders it needs its own colour. */
export const topInk = (k) => (k.pattern === 'sleeves' ? k.ground : k.pattern === 'yoke' ? WHITE : k.ink)

/** The page's own two colours, for posts that belong to no club: gold before the deadline, navy for the rest. */
export const GOLD = kit(APP.gold, NAVY_INK, APP.goldPress, { pop: NAVY_INK })
export const NAVY = { ...kit(APP.bg, WHITE, APP.bg, { trim: APP.gold, pop: APP.gold }), hem: [APP.surface, WHITE] }
/** The deep ground for general cards: the owner finds pale ones weak. */
export const NIGHT = { ...NAVY, deep: APP.surface }
/** The quiet ground for anything about a club or a match: the club's colour is then one block on it, not the whole card. */
export const LIGHT = kit('#F1F3F7', NAVY_INK, '#DFE4ED', { trim: APP.gold, pop: NAVY_INK })

/** A club without a kit here still gets a card, in the page's own navy. */
export const clubKit = (code) => { const k = CLUB_KITS[code]; return k ? { ...k, hem: hemOf(k) } : { ...NAVY, ground: APP.surface2 } }

/** The bottom strip belongs to the club too: the shirt's darker shade, or its dark ink when the shirt is pale. */
const hemOf = (k) => (k.pattern === 'hoops' ? [k.trim, WHITE] : k.ink === WHITE ? [k.deep, WHITE] : [k.ink, WHITE])

/* ── when both teams wear the same colour, the visitors change, as they would on the pitch ── */

const CLASH = 0.13
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

function oklab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.0782341 * m - 0.808675766 * s]
}

export function isClash(a, b) {
  const [x, y] = [oklab(a.ground), oklab(b.ground)]
  return Math.hypot(...x.map((v, i) => v - y[i])) < CLASH
}

const BIG_THREE = ['AHL', 'ZAM', 'PYR']
const flatPaint = (k) => (k.pattern === 'hoops' ? WHITE : k.ground)
/**
 * The two grounds of a match. When they are too close, one side takes the darker shade of its own colour: the
 * visitors, unless the visitors are one of the big three, whose fans must always see their own shirt.
 */
export function grounds(homeCode, awayCode) {
  const [h, a] = [clubKit(homeCode), clubKit(awayCode)]
  if (!isClash(h, a)) return [flatPaint(h), flatPaint(a)]
  return BIG_THREE.includes(awayCode) && !BIG_THREE.includes(homeCode) ? [h.deep, flatPaint(a)] : [flatPaint(h), a.deep]
}

/** Without lines across the bottom, where they would run through the words. Every other pattern stays. */
export const plain = (k) => (k.pattern === 'hoops' ? { ...k, pattern: 'plain' } : k)

/** White with the club's own colour on it, for clubs without a set change shirt. */
const changeOf = (k) => k.change ?? kit('#FFFFFF', k.ground, '#E6EAF1', { trim: k.ground, pop: k.ground, pattern: 'plain' })

export function pair(homeCode, awayCode) {
  const home = clubKit(homeCode)
  const away = clubKit(awayCode)
  if (!isClash(home, away)) return [home, away]
  // The big three keep their colours: when one of them visits, it is the hosts who change.
  const keeps = ['AHL', 'ZAM', 'PYR'].includes(awayCode) && !['AHL', 'ZAM', 'PYR'].includes(homeCode)
  return keeps ? [changeOf(home), away] : [home, changeOf(away)]
}

const luminance = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }

/** The club's colour as a bar or a line on the deep ground, or its second colour when the first would sink into it. */
export function onDark(code) {
  const k = clubKit(code)
  const shows = (hex) => (luminance(hex) + 0.05) / (luminance(APP.bg) + 0.05) >= 2
  return [k.ground, k.trim, k.pop].find(shows) ?? WHITE
}
