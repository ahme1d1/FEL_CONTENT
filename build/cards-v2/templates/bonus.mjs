/** After a match: only the men who took the extra points. Three shapes; ties can make it four or five men. */

import { DISPLAY, HEM, esc, shirtCard } from '../theme.mjs'
import { NIGHT, pair, plain } from '../kits.mjs'
import { crest, ltr, print } from './parts.mjs'
const INK = '#17181C'
const RATIO = 600 / 576
const plus = (n, size, style = '') => ltr(`+${esc(n)}`, `font-family:${DISPLAY};font-size:${size}px;line-height:.84;${style}`)
const man = (ctx, p, w, style) => { const src = ctx.cutout(p.photo); return src ? `<img src="${esc(src)}" alt="" style="position:absolute;width:${w}px;height:${Math.round(w * RATIO)}px;${style}">` : '' }

/** Each man in his side's colours; the same club twice in a row takes its darker shade, so the men stay apart. */
function dressed(d) {
  const [home, away] = pair(d.home, d.away).map(plain)
  return d.men.reduce((out, p) => {
    const k = p.club === d.home ? home : away
    const before = out.at(-1)
    const isRepeat = before && before.club === p.club && !before.isDark
    const dark = k.ink === '#FFFFFF' ? k.deep : '#E4E6EA'
    return [...out, { ...p, k, isDark: isRepeat, ground: isRepeat ? dark : k.ground }]
  }, [])
}

/** The match in one small line: this is not the result card. */
const line = (d, ctx, size = 76) => `<div style="display:flex;align-items:center;gap:18px;font-size:38px;font-weight:700">${crest(ctx, d.home, size)}<span>${esc(d.homeName)}</span><span style="opacity:.6">×</span><span>${esc(d.awayName)}</span>${crest(ctx, d.away, size)}</div>`
const head = (d, ctx) => `<div>${print('نقاط إضافية', 168, 'line-height:1.02')}<div style="margin-top:6px">${line(d, ctx)}</div></div>`

/** Side by side, the most points widest. */
export function bonusColumns(d, ctx) {
  const men = dressed(d)
  const from = 398
  const share = men.length === 3 ? [400, 350, 330] : men.map(() => 1080 / men.length)
  const label = 128
  let right = 0
  const cols = men.map((p, i) => {
    const w = share[i]
    const x = right
    right += w
    const face = Math.round(Math.min(w * 1.16, 470))
    return `<div style="position:absolute;top:${from}px;bottom:${HEM}px;right:${x}px;width:${w}px;background:${p.ground};color:${p.k.ink};overflow:hidden"><div style="text-align:center;padding-top:44px">${plus(p.bonus, men.length > 3 ? 190 : [268, 224, 200][i], `color:${p.k.pop}`)}</div>${man(ctx, p, face, `left:50%;margin-left:${-face / 2}px;bottom:${label - 4}px`)}<div style="position:absolute;inset-inline:0;bottom:0;height:${label}px;background:${INK};color:#fff;padding:26px 14px 0;text-align:center">${print(p.name, i ? 58 : 66)}</div></div>`
  })
  return shirtCard({ kit: NIGHT, label: d.label, top: 128, body: head(d, ctx), under: cols.join('') })
}
