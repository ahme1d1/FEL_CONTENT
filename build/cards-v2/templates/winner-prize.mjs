/** The round's winner and what the winner gets: the shirt is the hero, and the card says it is the prize. */

import { APP } from '../app-colours.mjs'
import { DISPLAY, SIDE, esc, shirtCard } from '../theme.mjs'
import { clubKit } from '../kits.mjs'
import { NUM, counted, crest, print } from './parts.mjs'
import { DARK, YELLOW } from './faces.mjs'
import { flatPitch, kitRows } from './eleven-faces.mjs'
import { pixels } from './pixels.mjs'
import { dress, golden } from './winner.mjs'

const round = (label) => String(label).replace('الجولة', '').trim()
const stage = (code) => { const { ground } = dress(code); return { ...ground, pattern: ground.pattern === 'hex' ? 'hex' : 'plain' } }
const isYellow = (k) => k.ink !== '#FFFFFF'
/** The gold of the prize, or navy where the club itself is yellow. */
const prizeColors = (k) => (isYellow(k) ? { bg: DARK, ink: YELLOW, shade: APP.surface2 } : { bg: YELLOW, ink: DARK, shade: APP.goldPress })
const says = (data) => `تيشيرت ${data.clubName ?? 'ناديه'}`

/* ── the shirt, from the front, with the badge on it ── */

const CLOTH = 'M138 22C166 58 234 58 262 22L322 42C342 50 356 64 364 82L400 176L332 208L312 172C308 238 310 322 316 402C240 414 160 414 84 402C90 322 92 238 88 172L68 208L0 176L36 82C44 64 58 50 78 42Z'
let clip = 0
function prizeShirt(ctx, code, width) {
  const k = clubKit(code)
  const white = k.pattern === 'hoops'
  const cloth = white ? '#FFFFFF' : k.ground
  const id = `p${(clip = (clip + 1) % 1e6)}`
  const down = (xs, w) => `<path d="${xs.map((x) => `M${x} 0V420`).join('')}" stroke="${k.trim}" stroke-width="${w}"></path>`
  const cut = {
    hoops: `<path d="M0 214H400M0 252H400" stroke="${k.trim}" stroke-width="24"></path>`,
    stripes: down([110, 170, 230, 290], 30), ribbon: down([128, 272], 40), centre: down([200], 74),
    yoke: `<path d="M0 0H400V112H0Z" fill="${k.trim}"></path>`,
    sleeves: `<path d="M0 0H78L90 210H0ZM400 0H322L310 210H400Z" fill="${k.trim}"></path>`,
    halves: `<path d="M200 0H400V420H200Z" fill="${k.trim}"></path>`,
  }[k.pattern] ?? ''
  const trim = k.trim === k.ink && !white ? '#FFFFFF' : k.trim
  const badge = Math.round(width * 0.25)
  const sticker = ['7px 0', '-7px 0', '0 7px', '0 -7px'].map((o) => `drop-shadow(${o} 0 #fff)`).join(' ')
  return `<div style="position:relative;width:${width}px;filter:${white ? 'none' : sticker}"><svg width="${width}" height="${Math.round(width * 1.03)}" viewBox="0 0 400 412" aria-hidden="true" style="display:block;overflow:visible"><defs><clipPath id="${id}"><path d="${CLOTH}"></path></clipPath></defs>
    <g clip-path="url(#${id})"><rect width="400" height="412" fill="${cloth}"></rect>${cut}<path d="M88 172C86 250 90 330 84 402L128 408C116 320 120 240 88 172ZM312 172C314 250 310 330 316 402L272 408C284 320 280 240 312 172Z" fill="#000" opacity=".10"></path><path d="M0 170L70 203M400 170L330 203" stroke="${trim}" stroke-width="18"></path></g>
    <path d="M138 22C166 58 234 58 262 22" fill="none" stroke="${trim}" stroke-width="15" stroke-linecap="round"></path></svg>
    <div style="position:absolute;left:50%;top:${white ? 54 : 42}%;transform:translate(-50%,-50%)">${code ? crest(ctx, code, white ? badge : Math.round(badge * 1.25)) : ''}</div></div>`
}

/* ── shared pieces ── */

const num = (text, size, height, style = '') => `<span style="display:block;font-family:${DISPLAY};font-size:${size}px;line-height:${Math.round(height * 1.2)}px;height:${height}px;${NUM};${style}">${esc(text)}</span>`
const score = (data, size, color) => `<div style="display:flex;align-items:flex-end;justify-content:center;gap:18px;color:${color}">${num(data.points, size, Math.round(size * 0.74))}<span style="font-family:${DISPLAY};font-size:${Math.round(size * 0.36)}px;line-height:1">${counted(data.points, 'نقطة')}</span></div>`
const card = (data, k, rest) => shirtCard({ kit: k, tag: `بطل الجولة ${round(data.label)}`, label: '', ...rest })

/* ── the prize and the team that won it ── */

const PITCH = 506
const prizeStrip = (data, c, clear = SIDE, height = 104) => `<div style="position:absolute;inset-inline:0;top:${PITCH - height}px;height:${height}px;background:${c.bg};color:${c.ink};display:flex;align-items:center;gap:22px;padding:4px ${SIDE}px 0 ${clear}px"><span style="font-family:${DISPLAY};font-size:60px;line-height:1.2;white-space:nowrap">الجايزة</span><span style="width:6px;height:62px;background:${c.ink}"></span><div style="flex:1;min-width:0">${print(says(data), 100, 'line-height:1.1')}</div></div>`

/** The shirt comes down over the strip that names it; his men are on the grass below. */
export function prizePitch(data, ctx) {
  const k = stage(data.club)
  const c = prizeColors(k)
  const under = `${pixels(k.deep, [{ x: 0, y: 330, reach: 22 }], { seed: 4, avoid: [{ x: 0, y: 0, w: 1080, h: 124 }, { x: 470, y: 0, w: 610, h: 560 }] })}${flatPitch(PITCH)}${kitRows(ctx, data.lines, PITCH, 40, 10)}${prizeStrip(data, c, 390)}<div style="position:absolute;left:40px;top:132px">${prizeShirt(ctx, data.club, 350)}</div>`
  return card(data, k, { top: 134, bottom: 0, under, body: `<div style="width:560px;height:262px;display:flex;flex-direction:column;justify-content:center">${print(data.name, 122, 'line-height:1.1')}<div style="display:flex;margin-top:8px">${score(data, 180, golden(k))}</div></div>` })
}
