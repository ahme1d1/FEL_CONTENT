/** The round's best eleven on the pitch with their own photos. Larger men, brighter grass, and no boxes over their chests. */

import { DISPLAY, HEM, esc, shirtCard } from '../theme.mjs'
import { NIGHT } from '../kits.mjs'
import { NUM, print, shirt } from './parts.mjs'
import { value } from './calm/block.mjs'
import { DARK, YELLOW } from './faces.mjs'

const [LIGHT, DEEP] = ['#1C8A47', '#187D3F']
const TOP = 262
const roundOf = (data) => String(data.label).split(' · ')[0]
const head = (data) => `<div style="flex-shrink:0;height:126px;display:flex;align-items:center;justify-content:space-between;gap:24px"><div style="flex:1;min-width:0">${print('تشكيلة الجولة', 118, 'line-height:1.05')}</div><div style="display:flex;align-items:baseline;gap:12px;font-family:${DISPLAY};line-height:1;color:${YELLOW}">${value(data.total, 124)}<span style="font-size:42px">نقطة</span></div></div>`

const LINES = '<path d="M30 500H1050M30 24H1050V976H30Z"/><circle cx="540" cy="500" r="138"/><path d="M270 24V166H810V24M400 24V84H680V24M270 976V834H810V976M400 976V916H680V976"/>'
/** The whole pitch from above, mown in bands, from edge to edge. */
export const flatPitch = (top = TOP) => `<div aria-hidden="true" style="position:absolute;inset:${top}px 0 ${HEM}px;background:repeating-linear-gradient(180deg,${LIGHT} 0 97px,${DEEP} 97px 194px)"><svg viewBox="0 0 1080 1000" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><g fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="6">${LINES}</g></svg></div>`
const rows = (lines, man, pad, top = TOP) => { const area = 1350 - top - HEM; const tall = Math.floor((area - pad * 2) / lines.length); return `<div style="position:absolute;inset:${top + pad}px 0 auto;height:${area - pad * 2}px;display:flex;flex-direction:column">${lines.map((line) => { const slot = Math.min(290, Math.floor(1060 / line.length)); return `<div style="height:${tall}px;display:flex;justify-content:center;gap:${line.length < 4 ? 44 : 0}px;align-items:flex-end">${line.map((p) => man(p, slot, tall)).join('')}</div>` }).join('')}</div>` }
const card = (data, under) => shirtCard({ kit: NIGHT, label: roundOf(data), top: 124, bottom: 0, body: head(data), under })

/** The same card with every man's club shirt in place of his photo. */
const kit = (ctx, name = 44, air = 25) => (p, slot, tall) => {
  const h = tall - Math.round(name * 1.12) - air
  const coin = Math.round(h * 0.47)
  return `<div style="width:${slot}px;display:flex;flex-direction:column;align-items:center;padding-bottom:4px"><div style="position:relative">${shirt(ctx, p.club, h)}<div style="position:absolute;right:-${Math.round(coin * 0.42)}px;bottom:0;width:${coin}px;height:${coin}px;border-radius:50%;background:${YELLOW};color:${DARK};border:5px solid #fff;font-family:${DISPLAY};font-size:${Math.round(coin * 0.66)}px;line-height:${Math.round(coin * 0.98)}px;text-align:center;${NUM}">${esc(p.points)}</div>${p.captain ? `<div style="position:absolute;left:-${Math.round(coin * 0.5)}px;top:0;width:${Math.round(coin * 0.76)}px;height:${Math.round(coin * 0.76)}px;border-radius:50%;background:${DARK};color:#fff;border:4px solid #fff;font-family:${DISPLAY};font-size:${Math.round(coin * 0.52)}px;line-height:${Math.round(coin * 0.72)}px;text-align:center">C</div>` : ''}</div><div style="width:${slot - 10}px;text-align:center;color:#fff;margin-top:4px">${print(p.name, name, 'line-height:1.12')}</div></div>`
}
export const kitRows = (ctx, lines, top = TOP, name = 44, air = 25) => rows(lines, kit(ctx, name, air), 10, top)
export const elevenKits = (data, ctx) => card(data, flatPitch() + rows(data.lines, kit(ctx), 14))
