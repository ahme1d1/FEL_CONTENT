/** Cards that ask something: who is captain, how will it end. Three shapes each. */

import { DISPLAY, HEM, esc, shirtCard } from '../theme.mjs'
import { pair } from '../kits.mjs'
import { crest, ltr, print, split } from './parts.mjs'

/* ── predict the score ── */

const when = (data) => { const [day, time = ''] = split(data.when); return [day, time.replace(/[\u200e\u200f]/g, '')] }

/** The two colours cut on a slant, badges large, the score boxes on the cut. */
export function predictB(data, ctx) {
  const [day, time] = when(data)
  const [home, away] = pair(data.home.club, data.away.club)
  const box = (k) => `<span style="width:190px;height:230px;border-radius:28px;background:#fff;color:${k.ground === '#FFFFFF' || k.ground === '#FFFFFE' ? k.ink : k.ground};font-family:${DISPLAY};font-size:190px;line-height:258px;text-align:center;box-shadow:0 14px 26px rgba(0,0,0,.25)">؟</span>`
  const name = (s, k, align) => `<div style="display:flex;align-items:center;gap:26px;color:${k.ink};flex-direction:${align === 'right' ? 'row' : 'row-reverse'}">${crest(ctx, s.club, 230)}<div style="flex:1;min-width:0;text-align:${align}">${print(s.name, 130)}</div></div>`
  return shirtCard({
    kit: { ...home, pattern: 'plain' }, left: null, label: data.label,
    under: `<div aria-hidden="true" style="position:absolute;inset:0 0 ${HEM}px;background:${away.ground};clip-path:polygon(0 38%,100% 64%,100% 100%,0 100%)"></div>`,
    body: `<div style="margin-top:20px">${name(data.home, home, 'right')}</div><div style="flex:1;display:flex;align-items:center;justify-content:center">${ltr(`${box(away)}${box(home)}`, 'display:flex;gap:26px')}</div>${name(data.away, away, 'left')}<div style="display:flex;align-items:baseline;justify-content:space-between;color:${away.ink};font-family:${DISPLAY};line-height:1.1;margin-top:26px"><span style="font-size:72px">توقع النتيجة</span><span style="font-size:44px;display:flex;gap:20px"><span>${esc(day)}</span>${ltr(esc(time))}</span></div>`,
  })
}
