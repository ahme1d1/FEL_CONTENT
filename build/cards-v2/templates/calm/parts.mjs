/** Pieces the cards share. Each returns an HTML string; every value goes through `esc`. */

import { DISPLAY, esc } from '../../theme.mjs'

export const NUM = 'font-variant-numeric:tabular-nums'
export const ltr = (html, style = '') => `<span dir="ltr" style="${style}">${html}</span>`

/** Printed lettering. One line that shrinks to the width it is given. */
export const print = (text, size, style = '') => `<div data-fit style="font-family:${DISPLAY};font-weight:400;font-size:${size}px;line-height:1.12;${style}">${esc(text)}</div>`

/** A headline of one or more lines, and a plain line under it. */
export function title(text, sub = '', size = 118) {
  return `<div style="flex-shrink:0">${String(text).split('\n').map((line) => print(line, size, 'line-height:1.06')).join('')}${sub ? `<div style="font-size:34px;line-height:1.5;margin-top:${Math.round(size * 0.15)}px">${esc(sub)}</div>` : ''}</div>`
}

export const crest = (ctx, code, size) => `<img src="${esc(ctx.crest(code))}" alt="" style="display:block;width:${size}px;height:${size}px;object-fit:contain;flex-shrink:0">`
export const split = (meta) => String(meta ?? '').split(' · ')

/** Arabic counts three to ten with the plural: «9 أهداف» but «15 هدف». */
const FEW = { هدف: 'أهداف', نقطة: 'نقط', ماتش: 'ماتشات' }
export const counted = (n, word) => (Number(n) >= 3 && Number(n) <= 10 ? (FEW[word] ?? word) : word)

/* ── the fourth official's board ── */

const DOTS = {
  0: '0111010001100011000110001100010111 0', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11110000010000101110000010000111110',
  4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '01110100001000011110100011000101110', 7: '11111000010001000100010000100001000',
  8: '01110100011000101110100011000101110', 9: '01110100011000101111000010000101110', '+': '00000001000010011111001000010000000', '-': '00000000000000011111000000000000000',
}
const NARROW = { ':': '0110110', '.': '0000001' }

/** Digits made of lamps, lit and unlit, the way the board on the touchline shows them. */
export function lamps(text, lit, dot) {
  const step = dot * 1.32
  let x = 0
  const out = []
  for (const ch of String(text).replace('−', '-')) {
    const wide = DOTS[ch]?.replace(/ /g, '')
    const cols = wide ? 5 : 1
    const bits = wide ?? NARROW[ch]
    if (!bits) continue
    for (let i = 0; i < cols * 7; i++) out.push(`<circle cx="${(x + (i % cols) + 0.5) * step}" cy="${(Math.floor(i / cols) + 0.5) * step}" r="${dot / 2}" fill="${bits[i] === '1' ? lit : '#26282C'}"></circle>`)
    x += cols + 1
  }
  return `<svg width="${(x - 1) * step}" height="${7 * step}" viewBox="0 0 ${(x - 1) * step} ${7 * step}" aria-hidden="true" style="display:block;flex-shrink:0">${out.join('')}</svg>`
}

export const board = (inner, style = '') => `<div style="background:#0D0E10;border:10px solid #3A3D43;border-radius:34px;color:#fff;${style}">${inner}</div>`
