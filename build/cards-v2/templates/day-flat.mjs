/** Today's matches: two men in every match, or the kick-off times as the headings, or a ticket for each match. */

import { DISPLAY, HEM, SIDE, esc, shirtCard } from '../theme.mjs'
import { NIGHT, clubKit, grounds } from '../kits.mjs'
import { clock, crest, print } from './parts.mjs'
import { YELLOW } from './faces.mjs'

const MANY = 6
const head = (data, size = 170) => `<div style="flex-shrink:0;height:176px;display:flex;align-items:center;justify-content:space-between;gap:24px"><div style="flex:1;min-width:0">${print(`${data.fixtures.length === 1 ? 'ماتش' : 'ماتشات'} ${data.day}`, size, 'line-height:1.05')}</div><div style="font-family:${DISPLAY};font-size:50px;line-height:1.1;color:${YELLOW};white-space:nowrap">${esc(data.date)}</div></div>`

/**
 * Matches as meetings, one under the other: a man from each club on his own colour, and `middle` between them.
 * With six or more there is no room for the men, so the badges stand in for them.
 */
export function meetings(ctx, fixtures, { from, middle, most = 460, gap = 8 }) {
  const n = fixtures.length
  const crowded = n >= MANY
  const room = 1350 - HEM - from - gap * (n - 1)
  const tall = Math.min(Math.floor(room / n), most)
  const start = from + Math.round((room - tall * n) / 2)
  const bust = Math.min(n === 1 ? 300 : 262, Math.round(tall * 1.06))
  const side = (code, name, k, photo, edge) => {
    const src = !crowded && photo ? ctx.cutout(photo) : null
    const face = src ? `<img src="${esc(src)}" alt="" style="position:absolute;bottom:0;${edge}:-6px;width:${bust}px">` : ''
    const inset = src ? bust - 24 : 40
    const words = crowded || !src
      ? `<div style="display:flex;align-items:center;gap:16px;flex-direction:${edge === 'right' ? 'row' : 'row-reverse'}">${crest(ctx, code, Math.min(120, Math.round(tall * 0.76)))}<div style="flex:1;min-width:0;text-align:${edge}">${print(name, Math.min(70, Math.round(tall * 0.62)))}</div></div>`
      : `<div style="display:flex;flex-direction:column;align-items:center;gap:8px">${crest(ctx, code, Math.min(130, Math.round(tall * 0.42)))}<div style="width:100%;text-align:center">${print(name, Math.min(66, Math.round(tall * 0.27)), 'line-height:1.05')}</div></div>`
    return `${face}<div style="position:absolute;top:0;bottom:0;${edge}:${inset}px;${edge === 'right' ? 'left' : 'right'}:${540 + (crowded ? 96 : 116)}px;display:flex;flex-direction:column;justify-content:center;color:${k.ink}">${words}</div>`
  }
  return fixtures.map((f, i) => {
    const [h, a] = [clubKit(f.home), clubKit(f.away)]
    const [hosts, visitors] = grounds(f.home, f.away)
    const box = `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:${NIGHT.ground};color:#fff;border-radius:${crowded ? 12 : 20}px;text-align:center;padding:${crowded ? '10px 16px 4px' : '20px 20px 10px'}">${middle(f, crowded)}</div>`
    return `<div style="position:absolute;inset-inline:0;top:${start + i * (tall + gap)}px;height:${tall}px;background:${hosts}"><div aria-hidden="true" style="position:absolute;inset:0;background:#fff;clip-path:polygon(0 0,54.4% 0,46.4% 100%,0 100%)"></div><div aria-hidden="true" style="position:absolute;inset:0;background:${visitors};clip-path:polygon(0 0,53.6% 0,45.6% 100%,0 100%)"></div>${side(f.home, f.homeName, h, f.homePhoto, 'right')}${side(f.away, f.awayName, a, f.awayPhoto, 'left')}${box}</div>`
  }).join('')
}
const lettered = (text, size, style = '') => `<div style="font-family:${DISPLAY};font-size:${size}px;line-height:1;white-space:nowrap;${style}">${text}</div>`

/** The vote: each match carries the number a fan answers with. */
export const goldenFaces = (data, ctx) => shirtCard({
  kit: NIGHT, label: data.label, top: 128,
  body: `<div style="flex-shrink:0">${print('أقوى ماتش في الجولة؟', 150, 'line-height:1.12')}</div>`,
  under: meetings(ctx, data.rows, { from: 330, middle: (f) => `${lettered(esc(f.n), 130, `color:${YELLOW};height:112px`)}<div style="font-size:26px;font-weight:700;line-height:1.35">${esc(f.when).split(' ')[0]}<br>${clock(String(f.when).replace(/^\S+\s/, ''), 34)}</div>` }),
})

/** A ticket for every match: a badge on each stub in its club's colour, the time between the names. */
export function dayTicketsFlat(data, ctx) {
  const n = data.fixtures.length
  const small = n >= MANY
  const stub = (code, side) => { const k = clubKit(code); const lines = k.pattern === 'hoops' ? `linear-gradient(#EDEEF0 0 80%,${k.trim} 80% 86%,#EDEEF0 86% 92%,${k.trim} 92%)` : k.ground; return `<div style="width:${small ? 110 : 206}px;flex-shrink:0;background:${lines};display:flex;align-items:center;justify-content:center;border-inline-${side}:${small ? 5 : 8}px dotted #fff">${crest(ctx, code, small ? 60 : 146)}</div>` }
  const rows = data.fixtures.map((f) => `<div style="flex:1;min-height:0;max-height:330px;display:flex;border-radius:${small ? 14 : 26}px;overflow:hidden;background:#fff;color:#17181C">${stub(f.home, 'end')}<div style="flex:1;min-width:0;display:flex;align-items:center;gap:14px;padding:0 20px;${small ? '' : 'flex-direction:column;justify-content:center;gap:4px'}">${small
    ? `<div style="flex:1;min-width:0;text-align:right">${print(f.homeName, 46)}</div>${clock(f.time, 40, 'color:#B81730')}<div style="flex:1;min-width:0;text-align:left">${print(f.awayName, 46)}</div>`
    : `<div style="width:100%;text-align:center">${print(`${f.homeName} × ${f.awayName}`, 76)}</div>${clock(f.time, 88, 'color:#B81730')}`}</div>${stub(f.away, 'start')}</div>`)
  return shirtCard({ kit: NIGHT, label: data.gameweek, top: 134, bottom: 30, body: `${head(data)}<div style="flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:${small ? 10 : 18}px;margin:12px -${SIDE - 34}px 0">${rows.join('')}</div>` })
}
