/** Pieces the cards share. Each returns an HTML string; every value goes through `esc`. */

import { DISPLAY, HEM, SIDE, esc } from '../theme.mjs'
import { NAVY, clubKit, plain } from '../kits.mjs'

export const NUM = 'font-variant-numeric:tabular-nums'
export const ltr = (html, style = '') => `<span dir="ltr" style="${style}">${html}</span>`

/** Printed lettering. One line that shrinks to the width it is given. */
export const print = (text, size, style = '') => `<div data-fit style="font-family:${DISPLAY};font-weight:400;font-size:${size}px;line-height:1.12;${style}">${esc(text)}</div>`

/** A headline of one or more lines, and a plain line under it. */
export function title(text, sub = '', size = 118) {
  return `<div style="flex-shrink:0">${String(text).split('\n').map((line) => print(line, size, 'line-height:1.06')).join('')}${sub ? `<div style="font-size:34px;line-height:1.5;margin-top:${Math.round(size * 0.15)}px">${esc(sub)}</div>` : ''}</div>`
}

export const crest = (ctx, code, size) => `<img src="${esc(ctx.crest(code))}" alt="" style="display:block;width:${size}px;height:${size}px;object-fit:contain;flex-shrink:0">`

/** «مهاجم · الأهلي» as two words with air between them. */
export const facts = (parts, style = '') => `<div style="display:flex;flex-wrap:wrap;gap:0 22px;${style}">${parts.filter(Boolean).map((p) => `<span>${esc(p)}</span>`).join('')}</div>`
export const split = (meta) => String(meta ?? '').split(' · ')

/** Arabic counts three to ten with the plural: «9 أهداف» but «15 هدف». */
const FEW = { هدف: 'أهداف', نقطة: 'نقط', ماتش: 'ماتشات' }
export const counted = (n, word) => (Number(n) >= 3 && Number(n) <= 10 ? (FEW[word] ?? word) : word)

/* ── shirts ── */

const KIT_PICTURE = { x: 15, y: 15, w: 59, h: 73 }
/** The app's own picture of a club's shirt, for players on a pitch. */
export function shirt(ctx, code, height) {
  const src = ctx.shirt(code)
  if (!src) return crest(ctx, code, height)
  const scale = height / KIT_PICTURE.h
  return `<div style="position:relative;width:${Math.round(KIT_PICTURE.w * scale)}px;height:${height}px"><img src="${esc(src)}" alt="" style="position:absolute;left:${-KIT_PICTURE.x * scale}px;top:${-KIT_PICTURE.y * scale}px;transform-origin:0 0;transform:scale(${scale})"></div>`
}

const BODY = 'M132 20C158 40 242 40 268 20L322 42C342 50 354 64 362 82L398 172L334 204L314 170C310 236 312 322 318 404C240 416 160 416 82 404C88 322 90 236 86 170L66 204L2 172L38 82C46 64 58 50 78 42Z'
let shirtId = 0
/** The back of a shirt, drawn: a name over a number. Any size stays sharp. */
export function printedShirt(k, { name = '', number = '', width, numberSize = 200, label = '' }) {
  const id = `s${(shirtId = (shirtId + 1) % 1e6)}`
  // The same cuts the cards wear, drawn on the shirt.
  const down = (xs, w) => `<path d="${xs.map((x) => `M${x} 0V420`).join('')}" stroke="${k.trim}" stroke-width="${w}"></path>`
  const marks = {
    hoops: `<path d="M0 316H400M0 350H400" stroke="${k.trim}" stroke-width="18"></path>`,
    stripes: down([110, 170, 230, 290], 30), ribbon: down([132, 268], 44), centre: down([200], 74),
    yoke: `<path d="M0 0H400V128H0Z" fill="${k.trim}"></path><path d="M0 131H400" stroke="#fff" stroke-width="6"></path>`,
    sleeves: `<path d="M0 0H76L92 210H0ZM400 0H324L308 210H400Z" fill="${k.trim}"></path>`,
    halves: '<path d="M200 0H400V420H200Z" fill="#000" opacity=".12"></path>',
  }[k.pattern] ?? ''
  const text = (value, y, size, fill, max) => `<text x="200" y="${y}" text-anchor="middle" direction="rtl" font-family="Lalezar" font-size="${size}" fill="${fill}" data-fitw="${max}">${esc(value)}</text>`
  return `<svg width="${width}" height="${Math.round(width * 1.04)}" viewBox="0 0 400 416" aria-hidden="true" style="display:block;overflow:visible"><defs><clipPath id="${id}"><path d="${BODY}"></path></clipPath></defs>
    <g clip-path="url(#${id})"><rect width="400" height="416" fill="${k.ground}"></rect>${marks}
      <path d="M86 170C84 250 88 330 82 404L120 408C112 320 118 240 86 170ZM314 170C316 250 312 330 318 404L280 408C288 320 282 240 314 170Z" fill="#000" opacity=".12"></path>
      <path d="M0 176L68 208M400 176L332 208" stroke="${k.trim}" stroke-width="16"></path></g>
    <path d="M132 20C158 40 242 40 268 20" fill="none" stroke="${k.trim}" stroke-width="13" stroke-linecap="round"></path>
    ${name ? text(name, 112, 54, k.ink, 210) : ''}${text(number, name ? 290 : 262, numberSize, k.ink, 214)}${label ? text(label, 356, 44, k.ink, 200) : ''}</svg>`
}

/* ── players ── */

const PHOTO = 600 / 576
/**
 * A player standing in a window of colour, head and shoulders above its edge. The window is as wide as the
 * picture, so the cut at his shoulders is the edge of the window. Without a cut-out the photo fills the
 * window, and without a photo his club's shirt hangs there.
 */
export function player(ctx, p, width, { tile, radius = 22, rise = 0.24, grey = false } = {}) {
  const k = clubKit(p.club)
  const height = Math.round(width * PHOTO)
  const back = tile ?? k.deep
  const cut = p.photo ? ctx.cutout(p.photo) : null
  const tone = grey ? 'filter:grayscale(1);' : ''
  if (cut) {
    return `<div style="position:relative;width:${width}px;height:${height - 4}px;flex-shrink:0;border-radius:0 0 ${radius}px ${radius}px;overflow:hidden"><div style="position:absolute;inset:${Math.round(height * rise)}px 0 0;background:${back};border-radius:${radius}px"></div><img src="${esc(cut)}" alt="" style="position:absolute;top:0;left:0;width:${width}px;height:${height}px;${tone}"></div>`
  }
  const inside = p.photo
    ? `<img src="${esc(ctx.photo(p.photo))}" alt="" style="width:100%;height:100%;object-fit:cover;${tone}">`
    : `<div style="padding-top:${Math.round(width * 0.08)}px">${printedShirt(k, { width: Math.round(width * 0.82) })}</div>`
  return `<div style="width:${width}px;height:${Math.round(height * (1 - rise))}px;flex-shrink:0;border-radius:${radius}px;overflow:hidden;background:${back};display:flex;justify-content:center;align-self:flex-end">${inside}</div>`
}

/** No photo: his club's shirt with the badge on it. */
const badgeShirt = (ctx, code, width, k) => `<div style="position:relative;width:${width}px;filter:drop-shadow(0 10px 16px rgba(0,0,0,.28))">${printedShirt(plain(k), { width })}<div style="position:absolute;left:50%;top:36%;transform:translateX(-50%)">${crest(ctx, code, Math.round(width * 0.4))}</div></div>`

/** The same man, big, standing on the hem. Whatever overlaps him hides the edges of the picture. */
export function standing(ctx, p, width, style = '', k = clubKit(p.club)) {
  const cut = p.photo ? ctx.cutout(p.photo) : null
  const base = `position:absolute;bottom:${HEM}px;${style}`
  if (cut) return `<img src="${esc(cut)}" alt="" style="${base};width:${width}px;margin-bottom:-6px">`
  return `<div style="${base};width:${width}px;display:flex;justify-content:center">${p.photo ? player(ctx, p, Math.round(width * 0.8)) : badgeShirt(ctx, p.club, Math.round(width * 0.9), k)}</div>`
}

/* ── the half-and-half scarf ── */

/** One match: the home side's half on the right, the visitors' on the left, and what matters sewn in the middle. */
export function scarf(ctx, { right, left, middle, height, middleWidth = 230, nameSize, crestSize }) {
  const size = nameSize ?? Math.round(height > 240 ? 92 : Math.min(64, height * (height < 110 ? 0.6 : 0.42)))
  const badge = crestSize ?? Math.round(Math.min(190, height * 0.7))
  const bands = (k, side) => `<div style="position:absolute;top:0;bottom:0;${side}:14px;width:26px;border-inline:8px solid ${k.trim}"></div>`
  const half = (s, side) => `<div style="position:relative;flex:1;min-width:0;background:${s.kit.ground};color:${s.kit.ink};display:flex;align-items:center;gap:18px;padding-${side}:${SIDE + 4}px;padding-${side === 'right' ? 'left' : 'right'}:16px;flex-direction:${side === 'right' ? 'row' : 'row-reverse'}">${bands(s.kit, side)}${crest(ctx, s.club, badge)}<div style="flex:1;min-width:0;text-align:${side}">${print(s.name, size)}</div></div>`
  return `<div data-row="fixture" style="display:flex;height:${height}px;margin:0 -${SIDE}px;flex-shrink:0">${half(right, 'right')}<div style="width:${middleWidth}px;flex-shrink:0;background:${NAVY.deep};color:#fff;display:flex;align-items:center;justify-content:center">${middle}</div>${half(left, 'left')}</div>`
}

/** «5:00» with a smaller PM, always left to right. */
export function clock(time, size, style = '') {
  const [digits, half = ''] = String(time).replace(/[\u200e\u200f]/g, '').split(' ')
  return `<span dir="ltr" style="display:inline-flex;align-items:baseline;gap:${Math.round(size * 0.12)}px;font-family:${DISPLAY};line-height:1;white-space:nowrap;${style}"><span style="font-size:${size}px">${esc(digits)}</span><span style="font-size:${Math.round(size * 0.5)}px">${esc(half)}</span></span>`
}

/**
 * A man placed by hand at `width`, for the cards where he stands on his club's colour. With no cut-out his
 * club's shirt hangs in the same place: a card never has a hole in it, and never a face that is not his.
 */
export function placed(ctx, p, width, style) {
  const src = p.photo ? ctx.cutout(p.photo) : null
  const height = Math.round(width * PHOTO)
  if (src) return `<img src="${esc(src)}" alt="" style="position:absolute;width:${width}px;height:${height}px;${style}">`
  const k = clubKit(p.club)
  // White on a coloured ground, or it would melt into the club's own cloth.
  // A white shirt keeps its two lines and turns a shade darker than the white it stands on.
  const own = k.pattern === 'hoops' ? { ...k, ground: '#D5D9DF' } : plain(k)
  const cloth = k.ink === '#FFFFFF' ? { ...k, ground: '#FFFFFF', trim: k.ground, pattern: 'plain' } : own
  const w = Math.round(width * 0.78)
  return `<div style="position:absolute;width:${width}px;height:${height}px;display:flex;align-items:center;justify-content:center;${style}"><div style="position:relative;width:${w}px">${printedShirt(cloth, { width: w })}<div style="position:absolute;left:50%;top:34%;transform:translateX(-50%)">${crest(ctx, p.club, Math.round(w * 0.4))}</div></div></div>`
}
