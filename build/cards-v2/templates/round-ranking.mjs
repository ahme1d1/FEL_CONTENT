/** The round's ranking while it is being played: each manager in the colours of the club he supports. */

import { DISPLAY, HEM, SIDE, esc, shirtCard } from '../theme.mjs'
import { NIGHT, clubKit, plain } from '../kits.mjs'
import { counted, crest, ltr, print } from './parts.mjs'

const FLOOR = 1350 - HEM
const num = (v, size, style = '') => ltr(esc(v), `display:block;font-family:${DISPLAY};font-size:${size}px;line-height:.86;font-variant-numeric:tabular-nums;${style}`)
const names = (p, size, sub) => `<div style="flex:1;min-width:0">${print(p.name, size, 'line-height:1.14;text-align:right')}<div data-fit style="font-size:${sub}px;font-weight:600;text-align:right">${esc(p.team)}</div></div>`

/** Two supporters of one club in a row: the second takes its darker shade, so the rows stay apart. */
function dressed(rows) {
  return rows.reduce((out, p) => {
    const k = plain(clubKit(p.club))
    const before = out.at(-1)
    const isRepeat = Boolean(before) && before.club === p.club && !before.isRepeat
    return [...out, { ...p, k, isRepeat, ground: isRepeat ? (k.ink === '#FFFFFF' ? k.deep : '#E4E6EA') : k.ground }]
  }, [])
}

/** Five bands, the first one tallest. */
export function rankingBands(d, ctx) {
  const [first, ...rest] = dressed(d.rows.slice(0, 5))
  const from = 318
  const lead = 270
  const tall = Math.floor((FLOOR - from - lead) / rest.length)
  const band = (p, y, h, main) => `<div style="position:absolute;inset-inline:0;top:${y}px;height:${h}px;background:${p.ground};color:${p.k.ink};display:flex;align-items:center;gap:28px;padding:0 ${SIDE}px"><span style="width:${main ? 78 : 74}px;text-align:center">${num(p.rank, main ? 170 : 116)}</span>${p.club ? crest(ctx, p.club, main ? 160 : 112) : ''}${names(p, main ? 100 : 64, main ? 38 : 30)}<div style="text-align:center;color:${p.k.pop}">${num(p.points, main ? 172 : 118)}${main ? `<span style="font-family:${DISPLAY};display:block;margin-top:-6px;font-size:50px;line-height:1.1">${counted(p.points, 'نقطة')}</span>` : ''}</div></div>`
  return shirtCard({ kit: NIGHT, label: d.label, top: 126, body: print('ترتيب الجولة', 184, 'line-height:1.02'), under: band(first, from, lead, true) + rest.map((p, i) => band(p, from + lead + i * tall, tall, false)).join('') })
}
