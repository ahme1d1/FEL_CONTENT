/** The one block of club colour a card is allowed, and quiet rows for everything else. */

import { APP } from '../../app-colours.mjs'
import { DISPLAY, esc } from '../../theme.mjs'
import { LIGHT, NAVY, clubKit } from '../../kits.mjs'
import { NUM, crest, ltr, print } from './parts.mjs'

export const value = (v, size, style = '') => ltr(esc(v), `font-family:${DISPLAY};font-size:${size}px;line-height:1;${NUM};${style}`)

/** The square of club colour that holds a badge at each end of a match. */
const cap = (ctx, code, size) => {
  const k = clubKit(code)
  const lines = k.pattern === 'hoops' ? `background:linear-gradient(#fff 0 78%,${k.trim} 78% 85%,#fff 85% 92%,${k.trim} 92%)` : `background:${k.ground}`
  return `<div style="width:${size}px;align-self:stretch;flex-shrink:0;${lines};display:flex;align-items:center;justify-content:center">${crest(ctx, code, Math.round(Math.min(size * 0.7, 150)))}</div>`
}

/** One match on one line: home on the right, visitors on the left, and what matters between them. */
export function matchRow(ctx, f, { height, middle, middleWidth = 210, on = NAVY }) {
  const dark = on === NAVY
  const size = Math.round(height > 220 ? 84 : Math.min(62, height * (height < 110 ? 0.66 : 0.4)))
  const name = (t, side) => `<div style="flex:1;min-width:0;text-align:${side}">${print(t, size)}</div>`
  return `<div data-row="fixture" style="display:flex;align-items:center;gap:20px;height:${height}px;flex-shrink:0;background:${dark ? APP.surface2 : '#FFFFFF'};color:${dark ? '#fff' : LIGHT.ink};border-radius:${Math.min(22, height / 5)}px;overflow:hidden">${cap(ctx, f.home, Math.min(height * 0.96, 200))}${name(f.homeName, 'right')}<div style="width:${middleWidth}px;flex-shrink:0;display:flex;align-items:center;justify-content:center">${middle}</div>${name(f.awayName, 'left')}${cap(ctx, f.away, Math.min(height * 0.96, 200))}</div>`
}

/** A thin line that shows on any ground. */
export const ruleOn = (k) => `2px solid ${k.ink}2B`
