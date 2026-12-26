/** Who is out: each man in colour on his own club's cloth, with the reason stamped beside him. Three shapes. */

import { DISPLAY, HEM, esc, shirtCard } from '../theme.mjs'
import { NIGHT, clubKit, plain } from '../kits.mjs'
import { crest, print } from './parts.mjs'

const WORD = { INJURED: 'مصاب', SUSPENDED: 'موقوف', DOUBTFUL: 'مشكوك فيه' }
const STAMP = { INJURED: ['#FFFFFF', '#C4142B'], SUSPENDED: ['#111216', '#FFFFFF'], DOUBTFUL: ['#FFC93C', '#17181C'] }
const FLOOR = 1350 - HEM
/** The app's photos are 192px wide: past this they look soft. */
const PHOTO_MAX = 540
const PHOTO_RATIO = 600 / 576

const cut = (ctx, p, width, style) => {
  const src = ctx.cutout(p.photo ?? '')
  const w = Math.min(width, PHOTO_MAX)
  return src ? `<img src="${esc(src)}" alt="" style="position:absolute;width:${w}px;height:${Math.round(w * PHOTO_RATIO)}px;${style}">` : ''
}
/** On a white shirt the white stamp would vanish, so there the injured one turns red. */
const stamp = (p, size, style = '') => {
  const isOnWhite = clubKit(p.club).pattern === 'hoops'
  const [bg, ink] = isOnWhite && p.status === 'INJURED' ? [STAMP.INJURED[1], '#FFFFFF'] : STAMP[p.status]
  return `<div style="background:${bg};color:${ink};font-family:${DISPLAY};font-size:${size}px;line-height:1.1;padding:${Math.round(size * 0.2)}px ${Math.round(size * 0.46)}px ${Math.round(size * 0.08)}px;border-radius:12px;white-space:nowrap;${style}">${WORD[p.status]}</div>`
}
const heading = (text, size) => `<div>${print(text, size, 'line-height:1.05')}</div>`

/** Four bands, each man at the right edge, with the reason he is out. The caption carries the deadline, so the card never does. */
export function absentBands(data, ctx) {
  const from = 322
  const rows = data.rows.slice(0, 4)
  const tall = Math.floor((FLOOR - from) / rows.length)
  const band = (p, i) => {
    const k = plain(clubKit(p.club))
    return `<div style="position:absolute;inset-inline:0;top:${from + i * tall}px;height:${tall}px;background:${k.ground};color:${k.ink};overflow:hidden">${cut(ctx, p, 268, 'right:26px;top:14px')}
      <div style="position:absolute;right:318px;left:290px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">${print(p.name, 100, 'line-height:1.1')}<div style="display:flex;align-items:center;gap:14px;font-size:38px;font-weight:700">${crest(ctx, p.club, 54)}<span>${esc(p.why ?? p.clubName)}</span></div></div>
      ${stamp(p, 62, `position:absolute;left:34px;top:50%;transform:translateY(-50%)`)}</div>`
  }
  return shirtCard({ kit: NIGHT, label: data.label, top: 128, body: heading('مش هيلعبوا', 176), under: rows.map(band).join('') })
}
