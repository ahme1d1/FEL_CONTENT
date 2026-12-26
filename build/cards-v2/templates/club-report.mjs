/** After a match: the club's best man. The caption says it in words; the card shows him. Three shapes beside the first one. */

import { DISPLAY, HEM, SIDE, esc, shirtCard } from '../theme.mjs'
import { clubKit, plain } from '../kits.mjs'
import { counted, crest, player, print } from './parts.mjs'
import { value } from './calm/block.mjs'

const isWhite = (k) => k.pattern === 'hoops'
const strong = (k) => (isWhite(k) ? { bg: k.trim, ink: '#fff' } : { bg: k.deep, ink: k.ink })
const cut = (ctx, p, w) => player(ctx, p, w, { tile: 'transparent', radius: 0 })

/** One man and one number: nothing else to read. */
export function reportPoster(data, ctx) {
  const k = plain(clubKit(data.club))
  const s = strong(clubKit(data.club))
  const [top] = data.rows
  const digits = String(top.points).length
  return shirtCard({
    kit: k, label: data.label, bottom: 0,
    under: `<div aria-hidden="true" style="position:absolute;inset-inline:0;top:150px;text-align:center;font-family:${DISPLAY};font-size:${digits > 1 ? 860 : 980}px;line-height:.8;color:${k.pop}">${esc(top.points)}</div><div style="position:absolute;left:50%;margin-left:-390px;bottom:${HEM + 236}px">${cut(ctx, top, 780)}</div><div aria-hidden="true" style="position:absolute;inset-inline:0;bottom:${HEM}px;height:242px;background:${s.bg}"></div>`,
    body: `<div style="position:absolute;inset-inline:${SIDE}px;bottom:0;height:242px;color:${s.ink};display:flex;align-items:center;gap:30px">${crest(ctx, data.club, 150)}<div style="flex:1;min-width:0">${print(top.name, 112, 'line-height:1.05')}<div style="font-size:35px">أعلى نقط في ${esc(data.clubName)}</div></div><div style="text-align:center;font-family:${DISPLAY};line-height:1">${value(top.points, 130)}<div style="font-size:44px">${counted(top.points, 'نقطة')}</div></div></div>`,
  })
}
