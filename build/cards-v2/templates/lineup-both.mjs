/** Both line-ups of one match on one card: each club's colour down its own side, its star on top, its eleven under him. */

import { APP } from '../app-colours.mjs'
import { DISPLAY, HEM, esc, shirtCard } from '../theme.mjs'
import { NIGHT, clubKit, grounds, plain } from '../kits.mjs'
import { NUM, clock, crest, print } from './parts.mjs'
import { DARK, YELLOW } from './faces.mjs'

const FLOOR = 1350 - HEM
const captainC = (size, dark) => `<span style="flex-shrink:0;width:${size}px;height:${size}px;border-radius:50%;background:${dark ? DARK : YELLOW};color:${dark ? '#fff' : DARK};font-family:${DISPLAY};font-size:${Math.round(size * 0.78)}px;line-height:${Math.round(size * 1.12)}px;text-align:center">C</span>`
const row = (p, k, size, tall) => `<div style="height:${tall}px;display:flex;align-items:center;gap:16px;border-top:2px solid ${k.ink}26"><span style="width:62px;flex-shrink:0;text-align:center;font-family:${DISPLAY};font-size:${size}px;line-height:1;padding-top:6px;color:${k.pop};${NUM}">${esc(p.number ?? '•')}</span><div style="flex:0 1 auto;min-width:0">${print(p.name, size, 'line-height:1.05;padding-top:6px')}</div>${p.captain ? captainC(36, k.ink !== '#FFFFFF') : ''}</div>`

function halves(data, inner) {
  const paints = grounds(data.home.club, data.away.club)
  const half = (s, i) => { const k = plain(clubKit(s.club)); return `<div style="position:absolute;top:0;height:${FLOOR}px;${i ? 'left' : 'right'}:0;width:540px;background:${paints[i]};color:${k.ink};overflow:hidden">${inner(s, k, i)}</div>` }
  return `${half(data.home, 0)}${half(data.away, 1)}<div aria-hidden="true" style="position:absolute;left:537px;top:0;width:6px;height:${FLOOR}px;background:#fff"></div>`
}
const frame = (data, under) => { const [h, a] = [clubKit(data.home.club), clubKit(data.away.club)].map(plain); return shirtCard({ kit: { ...h, hem: [APP.bg, '#fff'] }, left: a, label: 'التشكيل الرسمي', body: '', under }) }
const timeBox = (data, top) => `<div style="position:absolute;left:50%;top:${top}px;transform:translate(-50%,-50%);background:${NIGHT.ground};color:#fff;border:6px solid #fff;border-radius:22px;padding:16px 22px 6px;text-align:center">${clock(data.time, 58)}</div>`

/** Names only, as large as they go, with the badge and the shape on top. */
export function lineupBothNames(data, ctx) {
  const top = 400
  return frame(data, halves(data, (s, k) => `<div style="position:absolute;top:140px;inset-inline:28px;height:240px;display:flex;flex-direction:column;align-items:center;gap:8px">${crest(ctx, s.club, 138)}<div style="width:100%;text-align:center">${print(s.name, 96, 'line-height:1.05')}</div></div><div style="position:absolute;top:${top}px;inset-inline:26px">${s.men.map((p) => row(p, k, 54, 75)).join('')}</div>`) + timeBox(data, 212))
}
