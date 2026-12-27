/**
 * The news card, the owner's shape 1 (2026-12-27): the man or the club's badge on top, breaking into squares
 * over the news itself, which is a sentence of two or three lines with the words that matter in colour.
 * `*words*` in a line are those. A quote names who said it.
 */

import { APP } from '../app-colours.mjs'
import { DISPLAY, HEM, SIDE, esc, shirtCard } from '../theme.mjs'
import { clubKit, plain } from '../kits.mjs'
import { crest, print } from './parts.mjs'
import { pixels } from './pixels.mjs'

const FLOOR = 1350 - HEM, INK = '#17181C', YELLOW = APP.goldLight
/** A white-shirt club stands on its red, so the words stay white on a colour. */
const stage = (code) => { const k = clubKit(code); return k.pattern === 'hoops' ? { ...plain(k), ground: k.trim, deep: '#A80016', ink: '#FFFFFF', pop: YELLOW, hem: ['#16181D', '#fff'] } : { ...plain(k), pattern: k.pattern === 'hex' ? 'hex' : 'plain' } }
const lit = (k) => (k.ink === '#FFFFFF' ? YELLOW : INK)
const line = (text, size, hot, style = '') => `<div data-fit style="font-family:${DISPLAY};font-size:${size}px;line-height:1.2;${style}">${esc(text).replace(/\*(.+?)\*/g, `<span style="color:${hot}">$1</span>`)}</div>`
/** One size for all the lines, set by the longest, so no line looks louder by accident. */
const sizeOf = (lines, most) => Math.min(most, Math.floor(968 / (0.372 * Math.max(...lines.map((l) => l.replace(/\*/g, '').length)))))
const ICON = { news: '<path d="M4 4h13v16H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2h-1M7 8h7M7 12h7M7 16h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>', quote: '<path d="M10 6v7a5 5 0 0 1-5 5v-3a2 2 0 0 0 2-2H4V6zM20 6v7a5 5 0 0 1-5 5v-3a2 2 0 0 0 2-2h-3V6z" fill="currentColor"/>' }
const WORD = { news: 'خبر', quote: 'تصريح' }
const tag = (kind, bg, ink, h = 92) => `<div style="display:inline-flex;align-items:center;gap:16px;height:${h}px;padding:0 30px;background:${bg};color:${ink};font-family:${DISPLAY};font-size:${Math.round(h * 0.64)}px"><svg width="${Math.round(h * 0.56)}" height="${Math.round(h * 0.56)}" viewBox="0 0 24 24" aria-hidden="true">${ICON[kind]}</svg><span style="padding-top:6px;line-height:1">${WORD[kind]}</span></div>`
const who = (d, size, color, sub) => (d.who ? `<div style="min-width:0">${print(d.who.name, size, `color:${color};line-height:1.1`)}<div style="font-size:${Math.round(size * 0.46)}px;font-weight:700;color:${sub};line-height:1.3">${esc(d.who.role)}</div></div>` : '')
const box = (style, inner) => `<div style="position:absolute;${style}">${inner}</div>`
/** The man cut at the waist by whatever comes below him, or the club's badge when the story is the club's. */
function figure(ctx, d, { left, bottom, big, small, badge }) {
  const studio = d.photo && ctx.full(d.photo), cut = d.photo && ctx.cutout(d.photo)
  if (studio) return `<div style="position:absolute;left:${left - (big - 600) / 2}px;bottom:${bottom}px;width:${big}px;height:${big * 0.86}px;overflow:hidden"><img src="${esc(studio)}" alt="" style="display:block;width:${big}px"></div>`
  if (cut) return `<img src="${esc(cut)}" alt="" style="position:absolute;left:${left - (small - 600) / 2}px;bottom:${bottom}px;width:${small}px">`
  return box(`left:${left + 300 - badge / 2}px;bottom:${bottom + 70}px`, crest(ctx, d.club, badge))
}

export function newsPixels(d, ctx) {
  const k = stage(d.club), top = 800, tall = Math.floor((FLOOR - top - 130) / Math.max(3, d.lines.length) / 1.2)
  const edge = pixels(k.deep, [{ x: 0, y: top, reach: 12 }, { x: 1080, y: top, reach: 12 }], { seed: 4, avoid: [{ x: 0, y: 0, w: 1080, h: 420 }, { x: 330, y: 0, w: 420, h: top }] })
  return shirtCard({ kit: k, label: '', body: '', under: `${figure(ctx, d, { left: 240, bottom: 1350 - top, big: 760, small: 640, badge: 500 })}${edge}
    ${box(`inset-inline:0;top:${top}px;bottom:${HEM}px;background:${k.deep}`, '')}
    ${box(`right:${SIDE}px;left:${SIDE}px;top:${top - 40}px;display:flex;align-items:flex-start;gap:26px`, `${tag(d.kind, lit(k) === INK ? INK : YELLOW, lit(k) === INK ? '#fff' : INK)}${d.who ? `<div style="padding-top:44px;flex:1;min-width:0">${who(d, 62, lit(k), '#fff')}</div>` : ''}`)}
    ${box(`right:${SIDE}px;left:${SIDE}px;top:${top + 84 + (d.who ? 20 : 0)}px;bottom:${HEM + 18}px;display:flex;flex-direction:column;justify-content:center;color:#fff`, d.lines.map((l) => line(l, Math.min(sizeOf(d.lines, 104), tall), YELLOW)).join(''))}` })
}
