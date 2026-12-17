/**
 * Pieces several v2 templates share: a heading block, a crest, a round player photo that falls back
 * to the club crest, and a grey panel. Each returns an HTML string; every value goes through `esc`.
 */

import { T, esc } from '../theme.mjs'

/** A big headline with an optional grey line under it. `\n` in the title is a line break. */
export function heading(title, sub = '', { size = 96 } = {}) {
  const lines = String(title).split('\n').map(esc).join('<br>')
  return `<div style="display:flex;flex-direction:column;gap:18px">
    <div style="font-size:${size}px;font-weight:800;line-height:1.25">${lines}</div>
    ${sub ? `<div style="font-size:32px;color:${T.dim}">${esc(sub)}</div>` : ''}
  </div>`
}

export const crest = (ctx, code, size) =>
  `<img src="${esc(ctx.crest(code))}" alt="" style="width:${size}px;height:${size}px;object-fit:contain">`

/**
 * A player's round photo, or his club crest on the same disc when the API has no photo for him,
 * so a missing photo costs the face and not the card.
 */
export function avatar(ctx, { photo, club }, size, ring = '') {
  const border = ring ? `border:5px solid ${ring};` : ''
  if (photo) {
    return `<img src="${esc(ctx.photo(photo))}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;background:${T.surface2};${border}box-sizing:border-box">`
  }
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${T.surface2};${border}box-sizing:border-box;display:flex;align-items:center;justify-content:center">${crest(ctx, club, Math.round(size * 0.62))}</div>`
}

export const panel = (inner, style = '') =>
  `<div style="background:${T.surface};border-radius:24px;${style}">${inner}</div>`

/**
 * A clock time on a card: «5:00» at full size with «PM» smaller beside it, held left-to-right so an
 * Arabic card never shows «PM 5:00». `time` is the builder's "5:00 PM".
 */
export function clockTime(time, size, style = '') {
  const [digits, ampm = ''] = String(time).split(' ')
  return `<span dir="ltr" style="display:inline-flex;align-items:baseline;gap:${Math.round(size * 0.14)}px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;${style}"><span style="font-size:${size}px">${esc(digits)}</span><span style="font-size:${Math.round(size * 0.42)}px">${esc(ampm)}</span></span>`
}
