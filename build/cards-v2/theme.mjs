/**
 * The frame every card shares: a quiet ground, one line at the top, and the hem with the store buttons. Display type is Lalezar, everything small is Alexandria.
 */

import { APP } from './app-colours.mjs'
import { NAVY, topInk } from './kits.mjs'

export const FEED = { w: 1080, h: 1350 }
export const STORY = { w: 1080, h: 1920 }
export const SIDE = 56
export const HEM = 118
export const DISPLAY = 'Lalezar,Alexandria,sans-serif'

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Every piece of data reaches the card through this. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c])

const LOGO_PATHS = [
  ['evenodd', 'M389.3,603.7A237.3,237.3 0 1 0 863.9,603.7A237.3,237.3 0 1 0 389.3,603.7ZM416.8,603.7A209.8,209.8 0 1 0 836.4,603.7A209.8,209.8 0 1 0 416.8,603.7Z'],
  ['nonzero', 'M775.5,513.7L782.6,472.4L789,480.2L794.2,487.4L804.6,504L811.1,516.7L818,533.1L820.9,541.5L824.3,553.5L828.2,572.7L829.9,586.8L830.6,604.6L830.2,615.5L804.1,595.7ZM528.8,571.6L545.2,493.2L624.1,465.6L686.2,516.5L669.8,594.8L590.8,622.5ZM485.2,750.7L495.6,713.2L568.3,717.1L629.7,766.1L618.7,806.1L592,804.7L576.4,801.4L552.7,793.8L525.4,780.8L506,768.2ZM681.2,596.9L697.3,520L765.4,520L792.9,598.6L716,732ZM630.7,806.4L641.6,766.9L730.1,671.7L751.3,764L738.4,774.3L708.8,790.4L690.5,797.4L664.7,804.1L649.3,806.4ZM505.9,451.9L545.1,416.8L576.9,405.9L687.2,408.9L689.3,409.6L620.1,454.7L541.4,482.2ZM423.8,582.2L522.3,581.3L583.2,631.2L565.9,705.3L494.7,701.5Z'],
  ['nonzero', 'M305.7,328.6L764.2,7.7L970.5,489.1L878.8,512L695.4,145.2Z'],
  ['nonzero', 'M429.5,722.9L457,759.6L145.2,970.5ZM496,796.3L528,823.8L328.6,1016.3ZM391.7,632.3L403.1,666.7L53.5,764.2Z'],
]
export const logo = (size, fill = APP.gold) =>
  `<svg viewBox="0 0 1024 1024" width="${size}" height="${size}" aria-hidden="true" style="display:block">${LOGO_PATHS.map(([rule, d]) => `<path fill="${fill}" fill-rule="${rule}" d="${d}"></path>`).join('')}</svg>`

const APPLE = 'M17.05 12.04c-.03-3.05 2.49-4.51 2.6-4.58-1.42-2.07-3.62-2.36-4.4-2.39-1.86-.19-3.65 1.1-4.6 1.1-.96 0-2.42-1.08-4-1.05-2.04.03-3.95 1.19-5 3.02-2.13 3.69-.55 9.13 1.53 12.12 1.02 1.46 2.21 3.1 3.79 3.04 1.53-.06 2.1-.99 3.94-.99 1.84 0 2.36.99 3.97.96 1.65-.03 2.69-1.48 3.69-2.94 1.16-1.69 1.64-3.32 1.66-3.41-.04-.02-3.18-1.22-3.21-4.85zM14.04 3.4C14.86 2.4 15.42 1 15.27 0c-.86.04-1.94.58-2.79 1.59-.77.88-1.45 2.32-1.27 3.27.97.07 1.96-.49 2.83-1.46z'
const apple = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="${APPLE}"></path></svg>`
const play = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="#00C3FF" d="M3.6 1.8C3.2 2.1 3 2.7 3 3.4v17.2c0 .7.2 1.3.6 1.6L13.3 12z"></path><path fill="#00E676" d="M16.6 8.6 5.4 2C4.7 1.6 4 1.5 3.6 1.8L13.3 12z"></path><path fill="#FF3A44" d="M16.6 15.4 5.4 22c-.7.4-1.4.5-1.8.2L13.3 12z"></path><path fill="#FFD500" d="m20.3 10.7-3.7-2.1L13.3 12l3.3 3.4 3.7-2.1c1.1-.7 1.1-1.9 0-2.6z"></path></svg>`
const storeButton = (icon, top, name, k) =>
  `<div dir="ltr" style="display:flex;align-items:center;gap:${14 * k}px;height:${76 * k}px;padding:0 ${22 * k}px 0 ${18 * k}px;border-radius:${14 * k}px;background:#000;border:2px solid rgba(255,255,255,.28)">${icon}<div style="display:flex;flex-direction:column;line-height:1.1"><span style="font-size:${16 * k}px;font-weight:600;color:#D6D9DE">${top}</span><span style="font-size:${27 * k}px;font-weight:700;color:#fff;white-space:nowrap">${name}</span></div></div>`
export const storeButtons = (k = 1) =>
  `<div style="display:flex;gap:${14 * k}px">${storeButton(apple(40 * k), 'Download on the', 'App Store', k)}${storeButton(play(40 * k), 'GET IT ON', 'Google Play', k)}</div>`

/** «90+8» stays the right way round inside an Arabic label. */
const label1 = (text) => esc(text).replace(/\d+\+\d+/g, (m) => `<span dir="ltr" style="display:inline-block">${m}</span>`)

/**
 * The top line: what this is on the right, where reading starts, and our name in the left corner. The mark stands
 * on the card itself, in one colour that reads on that ground, with nothing drawn around it.
 */
function topLine(k, text, live, top, left) {
  const side = left ?? k
  const mark = !left && (k.ground === NAVY.ground || k.ground === '#1B1C20') ? NAVY.pop : topInk(side)
  return `<div style="position:absolute;top:${top}px;inset-inline:${SIDE}px;height:84px;display:flex;align-items:center;justify-content:space-between;gap:30px">
    <div style="min-width:0;flex:1;color:${topInk(k)};font-family:${DISPLAY};font-size:50px;line-height:1.2;white-space:nowrap">${live ? liveDot(k) : ''}${label1(text)}</div>
    <div dir="ltr" style="display:flex;align-items:center;gap:12px;flex-shrink:0;color:${topInk(side)}">${logo(80, mark)}<span style="font-family:${DISPLAY};font-size:36px;line-height:1;padding-top:6px;white-space:nowrap">Fantasy EG</span></div></div>`
}

/**
 * One short thing at the top, never two: the round. The big title already says what the card is. Where there is no
 * such title (a goal, full time, a winner), it says that instead, with the round's number in it.
 */
const SAYS_IT = ['نهاية المباراة', 'الشوط الأول']
const WITH_NUMBER = ['بطل الجولة', 'نجم الجولة', 'تشكيلة الجولة']
export function topText(tag, label, live) {
  if (live || !label || SAYS_IT.includes(tag)) return tag
  return WITH_NUMBER.includes(tag) ? label.replace('الجولة', tag) : label
}

const liveDot = (k) => `<span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:${topInk(k) === '#FFFFFF' ? '#FFFFFF' : '#D7263D'};margin-inline-end:14px;vertical-align:1px"></span>`

/** The hem: get the app, on every card. */
function hem(k, text) {
  const [bg, ink] = k.hem ?? [NAVY.deep, '#FFFFFF']
  return `<div style="position:absolute;inset-inline:0;bottom:0;height:${HEM}px;background:${bg};color:${ink};display:flex;align-items:center;justify-content:space-between;gap:24px;padding:0 40px">
    <div style="min-width:0;flex:1;display:flex;flex-direction:column"><span data-fit style="font-family:${DISPLAY};font-size:46px;line-height:1.15">${esc(text)}</span><span style="font-size:23px;font-weight:600;line-height:1.3;opacity:.9">العب ببلاش</span></div>${storeButtons()}</div>`
}

const HEX = (c) => `<svg width="100%" height="100%" aria-hidden="true" style="position:absolute;inset:0"><defs><pattern id="hex" width="112" height="194" patternUnits="userSpaceOnUse"><path d="M56 2 110 33V95L56 126 2 95V33ZM56 126V192M2 95-54 126M110 95 166 126" fill="none" stroke="${c}" stroke-width="3" opacity=".10"></path></pattern></defs><rect width="100%" height="100%" fill="url(#hex)"></rect></svg>`
const full = (css) => `<div style="position:absolute;inset:0;${css}"></div>`
const TOP = 134

/** How each shirt is cut, drawn on the card. `edge` is the outer side when a card is split between two clubs. */
const CUTS = {
  plain: () => '',
  // Low on the card, so the lines frame the content instead of crossing it.
  hoops: (k) => `<div style="position:absolute;inset-inline:0;bottom:${HEM + 16}px;height:54px;background:linear-gradient(${k.trim} 0 20px,transparent 20px 34px,${k.trim} 34px 54px)"></div>`,
  ribbon: (k) => `<div style="position:absolute;inset-inline:0;top:0;height:26px;background:repeating-linear-gradient(90deg,${k.trim} 0 60px,transparent 60px 120px)"></div>`,
  stripes: (k) => full(`background:repeating-linear-gradient(90deg,transparent 0 90px,${k.trim} 90px 180px)`),
  centre: (k) => `<div style="position:absolute;top:0;bottom:0;left:50%;width:340px;margin-left:-170px;background:linear-gradient(90deg,${k.trim} 0 12px,transparent 12px 36px,${k.trim} 36px 304px,transparent 304px 328px,${k.trim} 328px)"></div>`,
  yoke: (k) => `<div style="position:absolute;inset-inline:0;top:0;height:${TOP}px;background:${k.trim};border-bottom:8px solid #fff"></div>`,
  sleeves: (k, edge) => ['left', 'right'].filter((x) => !edge || x === edge).map((x) => `<div style="position:absolute;top:0;${x}:0;width:${edge ? 460 : 440}px;height:${TOP}px;background:${k.trim};clip-path:polygon(${x === 'left' ? '0 0,100% 0,84% 100%,0 100%' : '0 0,100% 0,100% 100%,16% 100%'})"></div>`).join(''),
  halves: () => `<div style="position:absolute;top:0;bottom:0;right:0;width:50%;background:rgba(0,0,0,.10)"></div>`,
  hex: () => HEX('#FFFFFF'),
}
const lines = (k, edge) => (CUTS[k.pattern] ?? CUTS.plain)(k, edge)

/** One club's colour edge to edge, or two clubs' side by side: the home side on the right. */
function ground(k, left) {
  const half = (x, side) => `<div aria-hidden="true" style="position:absolute;top:0;bottom:0;width:50%;${side}:0;overflow:hidden;background:${x.ground}">${lines(x, side)}</div>`
  return left ? half(k, 'right') + half(left, 'left') : `<div aria-hidden="true" style="position:absolute;inset:0">${lines(k)}</div>`
}

/** The card: a ground, the top line, the body, and the hem with the store buttons. `under` is drawn behind the body. */
export function shirtCard({ kit, left = null, tag = '', label = '', live = false, body, hemText = 'حمّل التطبيق', size = FEED, top = 150, bottom = 34, lineTop = 36, strip = true, under = '' }) {
  return `<div dir="rtl" style="width:${size.w}px;height:${size.h}px;box-sizing:border-box;position:relative;overflow:hidden;background:${kit.ground};color:${kit.ink};font-family:Alexandria,sans-serif;font-weight:600">
  ${ground(kit, left)}${under}${topLine(kit, topText(tag, label, live), live, lineTop, left)}
  <div style="position:absolute;top:${top}px;bottom:${(strip ? HEM : 0) + bottom}px;inset-inline:0;padding:0 ${SIDE}px;display:flex;flex-direction:column">${body}</div>
  ${strip ? hem(left ? { hem: ['#101114', '#FFFFFF'] } : kit, hemText) : ''}
</div>`
}

/** Runs in the page once the fonts are in: anything marked data-fit shrinks until it fits its own width. */
export const FIT_SCRIPT = () => {
  for (const el of document.querySelectorAll('[data-fit]')) {
    el.style.whiteSpace = 'nowrap'
    if (getComputedStyle(el).display === 'inline') el.style.display = 'block'
    for (let i = 0; i < 6 && el.scrollWidth > el.clientWidth + 1; i++) {
      el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * (el.clientWidth / el.scrollWidth) * 0.985}px`
    }
  }
  for (const el of document.querySelectorAll('[data-fitw]')) {
    const max = Number(el.dataset.fitw)
    const now = el.getComputedTextLength()
    if (now > max) el.setAttribute('font-size', Number(el.getAttribute('font-size')) * (max / now))
  }
}
