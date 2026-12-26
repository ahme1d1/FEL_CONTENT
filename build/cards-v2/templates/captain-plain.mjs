/** Who is captain? No players, so every fan answers with his own man. Flat colour, the armband and the question. */

import { DISPLAY, shirtCard } from '../theme.mjs'
import { NIGHT } from '../kits.mjs'
import { print } from './parts.mjs'
import { DARK, YELLOW } from './faces.mjs'

const letter = (text, size, style = '') => `<span style="font-family:${DISPLAY};font-size:${size}px;line-height:1;${style}">${text}</span>`

/** The armband from edge to edge, on the slant, with nothing on it but the C. */
const stitch = (side) => `<div style="position:absolute;inset-inline:0;${side}:34px;height:16px;background:${DARK}"></div>`
const band = `<div aria-hidden="true" style="position:absolute;left:-90px;width:1260px;top:530px;height:560px;background:${YELLOW};color:${DARK};transform:rotate(-8deg);display:flex;align-items:center;justify-content:center;padding-top:56px">${stitch('top')}${stitch('bottom')}${letter('C', 560)}</div>`

export const captainArmband = (data) => shirtCard({
  kit: NIGHT, label: data.label, top: 150, under: band,
  body: `<div style="flex-shrink:0">${print('مين الكابتن؟', 250, 'line-height:1.05;text-align:center')}</div>`,
})
