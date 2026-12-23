/**
 * The v2 card look: the app's Nile Night tokens (FEL_APP/src/theme/tokens.ts), Alexandria, the
 * real ball mark (FEL_CORE/src/client/lib/logoPaths.ts LOGO_FULL), and the shell every feed card
 * shares. Approved on the design canvas 2026-12-16.
 */

export const T = {
  bg: '#0B1420',
  surface: '#111C2B',
  surface2: '#182740',
  line: '#1E2630',
  text: '#F3F1E7',
  dim: '#969997',
  decor: '#5A5F64',
  gold: '#E7B249',
  goldLight: '#F6D37A',
  goldInk: '#1A1205',
  live: '#C9112B',
  liveText: '#FF5A6E',
  up: '#6BE39D',
  down: '#E26A6A',
  cyan: '#4ABCD9',
  orange: '#F08A3C',
  amber: '#F2C14E',
  lime: '#B2E34A',
  deep: '#3A4A63',
}

export const FEED = { w: 1080, h: 1350 }
export const STORY = { w: 1080, h: 1920 }

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Every piece of data reaches the card through this. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c])

const LOGO_PATHS = [
  ['evenodd', 'M389.3,603.7A237.3,237.3 0 1 0 863.9,603.7A237.3,237.3 0 1 0 389.3,603.7ZM416.8,603.7A209.8,209.8 0 1 0 836.4,603.7A209.8,209.8 0 1 0 416.8,603.7Z'],
  ['nonzero', 'M775.5,513.7L782.6,472.4L789,480.2L794.2,487.4L804.6,504L811.1,516.7L818,533.1L820.9,541.5L824.3,553.5L828.2,572.7L829.9,586.8L830.6,604.6L830.2,615.5L804.1,595.7ZM528.8,571.6L545.2,493.2L624.1,465.6L686.2,516.5L669.8,594.8L590.8,622.5ZM485.2,750.7L495.6,713.2L568.3,717.1L629.7,766.1L618.7,806.1L592,804.7L576.4,801.4L552.7,793.8L525.4,780.8L506,768.2ZM681.2,596.9L697.3,520L765.4,520L792.9,598.6L716,732ZM630.7,806.4L641.6,766.9L730.1,671.7L751.3,764L738.4,774.3L708.8,790.4L690.5,797.4L664.7,804.1L649.3,806.4ZM505.9,451.9L545.1,416.8L576.9,405.9L687.2,408.9L689.3,409.6L620.1,454.7L541.4,482.2ZM423.8,582.2L522.3,581.3L583.2,631.2L565.9,705.3L494.7,701.5Z'],
  ['nonzero', 'M305.7,328.6L764.2,7.7L970.5,489.1L878.8,512L695.4,145.2Z'],
  ['nonzero', 'M429.5,722.9L457,759.6L145.2,970.5ZM496,796.3L528,823.8L328.6,1016.3ZM391.7,632.3L403.1,666.7L53.5,764.2Z'],
]

export const logo = (size = 72) =>
  `<svg viewBox="0 0 1024 1024" width="${size}" height="${size}" aria-hidden="true">${LOGO_PATHS.map(
    ([rule, d]) => `<path fill="${T.gold}" fill-rule="${rule}" d="${d}"></path>`,
  ).join('')}</svg>`

/** A pill in the top bar: neutral, live, done, tip, engage or pause (half time). */
const TAGS = {
  neutral: `background:rgba(243,241,231,0.09);color:${T.text}`,
  done: `background:rgba(107,227,157,0.13);color:${T.up}`,
  live: `background:rgba(201,17,43,0.16);color:${T.liveText}`,
  tip: `border:2px solid ${T.gold};color:${T.goldLight}`,
  engage: `background:rgba(74,188,217,0.16);color:${T.cyan}`,
  pause: `background:rgba(242,193,78,0.16);color:${T.amber}`,
}

/**
 * The frame every 4:5 feed card shares: tag + label on the right, the mark on the left, the body,
 * then the lockup and the domain. `sponsor` adds the empty partner slot used on live cards; `dot` puts
 * the live dot in the tag and `glow` a colour wash behind the card, both for a match in progress.
 */
export function feedShell({ tag, tone = 'neutral', label = '', body, sponsor = false, dot = false, glow = '' }) {
  const wash = glow
    ? `<div aria-hidden="true" style="position:absolute;z-index:-1;width:1300px;height:1300px;border-radius:50%;background:${glow};left:-110px;top:300px"></div>`
    : ''
  const live = dot ? `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${T.liveText};margin-left:10px"></span>` : ''
  return `<div dir="rtl" style="width:${FEED.w}px;height:${FEED.h}px;box-sizing:border-box;position:relative;${glow ? 'isolation:isolate;' : ''}overflow:hidden;background:${T.bg};color:${T.text};font-family:Alexandria,sans-serif;display:flex;flex-direction:column;gap:32px;padding:64px 72px 56px">${wash}
  <div style="display:flex;justify-content:space-between;align-items:center;height:72px">
    <div style="display:flex;gap:16px;align-items:center">
      <span style="padding:10px 22px;border-radius:999px;font-size:28px;font-weight:700;${TAGS[tone]}">${live}${esc(tag)}</span>
      <span style="font-size:28px;font-weight:600;color:${T.dim}">${esc(label)}</span>
    </div>
    ${logo(72)}
  </div>
  <div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:32px">${body}</div>
  <div style="display:flex;justify-content:space-between;align-items:center;height:90px;border-top:2px solid ${T.line};padding-top:22px;box-sizing:border-box">
    <div dir="ltr" style="font-size:30px;font-weight:800;color:${T.gold};letter-spacing:0.02em">Fantasy <span style="color:${T.decor};font-weight:400">|</span> EG</div>
    ${sponsor ? `<div style="border:2px dashed ${T.decor};border-radius:12px;padding:10px 24px;font-size:22px;color:${T.dim}">مساحة الراعي الرسمي</div>` : ''}
    <div style="display:flex;align-items:center;gap:12px;font-size:24px;color:${T.dim}"><span style="font-weight:700;color:${T.text}">حمّل التطبيق</span><span dir="ltr">App Store · Google Play</span></div>
  </div>
</div>`
}

/**
 * Row height for a list of n rows in the space a card body leaves, so 2 matches and 10 matches
 * both fill the card without overflowing it.
 */
export function rowHeight(n, { available, gap, min = 64, max = 170 }) {
  const fit = Math.floor((available - gap * (n - 1)) / n)
  return Math.max(min, Math.min(max, fit))
}
