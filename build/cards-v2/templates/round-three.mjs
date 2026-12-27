/** General cards on dark grounds: the managers at the top, price moves, a sending-off, easy and hard fixtures. */

import { APP } from '../app-colours.mjs'
import { DISPLAY, HEM, SIDE, esc, shirtCard } from '../theme.mjs'
import { GOLD, NIGHT } from '../kits.mjs'
import { crest, facts, player, print, split } from './parts.mjs'
import { value } from './calm/block.mjs'

const UP = '#12834A'
const DOWN = '#B81730'
const PANEL = APP.surface2
const flush = `margin:0 -${SIDE}px`

/* ── the managers at the top ── */

const crown = (w) => `<svg width="${w}" height="${Math.round(w * 0.66)}" viewBox="0 0 120 80" aria-hidden="true"><path d="M8 22 34 46 60 8 86 46 112 22 102 70H18Z" fill="${GOLD.ground}"></path><circle cx="8" cy="18" r="8" fill="${GOLD.ground}"></circle><circle cx="60" cy="8" r="8" fill="${GOLD.ground}"></circle><circle cx="112" cy="18" r="8" fill="${GOLD.ground}"></circle></svg>`
const line2 = (r, size) => `<div style="flex:1;min-width:0">${print(r.team, size)}<div data-fit style="font-size:28px;line-height:1.35;opacity:.75">${esc(r.manager)}</div></div>`
/** Steps for three, and two waiting under them, each in a box of its own: on the strip's shade they ran into it. */
export function boardSteps(data) {
  const [a, b, c, ...rest] = data.rows
  const step = (r, h, main) => `<div style="flex:${main ? 1.15 : 1};min-width:0;text-align:center">${main ? `<div style="display:flex;justify-content:center;margin-bottom:8px">${crown(120)}</div>` : ''}<div style="padding:0 6px 14px">${print(r.team, main ? 62 : 50)}<div data-fit style="font-size:26px;opacity:.75">${esc(r.manager)}</div></div><div style="height:${h}px;background:${main ? GOLD.ground : PANEL};color:${main ? GOLD.ink : '#fff'};border-radius:24px;padding-top:26px">${value(r.points, main ? 136 : 108, 'display:block')}<span style="font-family:${DISPLAY};font-size:78px;line-height:1.2;opacity:.45">${esc(r.rank)}</span></div></div>`
  return shirtCard({ kit: NIGHT, label: data.label, bottom: 0, body: `<div style="flex-shrink:0">${print('مين على القمة؟', 160)}</div><div style="flex:1;min-height:0;display:flex;align-items:flex-end;gap:16px">${step(b, 296)}${step(a, 408, true)}${step(c, 232)}</div><div style="flex-shrink:0;display:flex;flex-direction:column;gap:14px;padding:16px 0 26px">${rest.map((r) => `<div data-row="waiting" style="height:106px;padding:0 28px;border-radius:24px;background:${PANEL};display:flex;align-items:center;gap:24px">${value(r.rank, 66, `width:56px;color:${GOLD.ground}`)}${line2(r, 48)}${value(r.points, 68)}</div>`).join('')}</div>` })
}

/* ── prices ── */

const arrow = (up, size, fill) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" style="flex-shrink:0;${up ? '' : 'transform:rotate(180deg)'}"><path d="M12 1.500 22.500 13H16.500V22.500H7.500V13H1.500Z" fill="${fill}"></path></svg>`
const sidesOf = (data) => [data.riser && [data.riser, true], data.faller && [data.faller, false]].filter(Boolean)
const move = (up) => (up ? 'سعره طلع' : 'سعره نزل')
/** Two floors, green over red, the arrow as big as the man. */
export function priceFloors(data, ctx) {
  const floor = ([p, up]) => `<div style="position:relative;flex:1;min-height:0;${flush};background:${up ? UP : DOWN};overflow:hidden"><div style="position:absolute;left:330px;top:50%;transform:translateY(-50%);opacity:.22">${arrow(up, 520, '#fff')}</div><div style="position:absolute;left:10px;bottom:-4px">${player(ctx, p, 430, { tile: 'transparent', radius: 0 })}</div><div style="position:absolute;inset:0 ${SIDE}px 0 auto;width:560px;display:flex;flex-direction:column;justify-content:center"><div style="display:flex;align-items:center;gap:16px;font-family:${DISPLAY};font-size:56px;line-height:1.1">${arrow(up, 54, '#fff')}${move(up)}</div>${print(p.name, 96)}${facts([p.clubName, p.pos], 'font-size:33px')}<div style="display:flex;align-items:baseline;gap:26px;margin-top:10px">${value(p.price, 190, 'line-height:.95')}${value(p.change, 76, `color:${GOLD.ground}`)}</div></div></div>`
  return shirtCard({ kit: NIGHT, label: data.label, bottom: 0, top: 136, body: sidesOf(data).map(floor).join('<div style="height:10px"></div>') })
}

/* ── sent off ── */

const minuteOf = (data) => `مباشر د ${String(data.minute).replace(/[\u200e\u200f]/g, '')}`
const lostBox = (data, bg, ink) => `<div style="display:inline-flex;align-items:baseline;gap:12px;background:${bg};color:${ink};border-radius:18px;padding:14px 32px 2px;font-family:${DISPLAY};line-height:1">${value(data.points, 100)}<span style="font-size:46px">نقاط</span></div>`
const RED = { ground: '#D90F26', ink: '#FFFFFF', deep: '#9C0819', trim: '#fff', pop: '#fff', pattern: 'plain', hem: ['#9C0819', '#FFFFFF'] }
const BLACK = { ground: '#121317', ink: '#FFFFFF', deep: '#000', trim: '#fff', pop: '#fff', pattern: 'plain', hem: ['#000000', '#FFFFFF'] }
const standing = (ctx, p, width, left, extra = '') => `<div style="position:absolute;left:${left}px;bottom:${HEM}px;margin-bottom:-4px;${extra}">${player(ctx, p, width, { tile: 'transparent', radius: 0 })}</div>`
/** Black, his picture drained of colour, and one red card in the air. */
export function offBlack(data, ctx) {
  return shirtCard({ kit: BLACK, live: true, tag: minuteOf(data), label: '', under: `${standing(ctx, data.player, 720, -30, 'filter:grayscale(1) contrast(1.05) brightness(.82)')}<div aria-hidden="true" style="position:absolute;right:96px;top:170px;width:300px;height:420px;border-radius:26px;background:${RED.ground};transform:rotate(12deg);box-shadow:0 30px 50px rgba(0,0,0,.5)"></div>`, body: `<div style="margin-top:auto;width:470px;margin-inline-start:0"><div style="font-family:${DISPLAY};font-size:250px;line-height:.95;color:#FF4055">طرد</div>${data.player.name.split(' ').map((w) => print(w, 100, 'line-height:1.02')).join('')}<div style="font-size:34px;margin:10px 0 16px">${esc(data.match)}${data.note ? `<br>${esc(data.note)}` : ''}</div>${lostBox(data, RED.ground, '#fff')}</div>` })
}
/** Only the answer: the five easiest matches, the hardest five beside them. */
export function easyEnds(data, ctx) {
  const all = data.rows.flatMap((r) => [{ club: r.home, name: r.homeName, vs: r.awayName, d: r.homeDifficulty, o: r.awayDifficulty }, { club: r.away, name: r.awayName, vs: r.homeName, d: r.awayDifficulty, o: r.homeDifficulty }])
  const easy = [...all].sort((a, b) => a.d - b.d || b.o - a.o).slice(0, 5)
  const hard = [...all].sort((a, b) => b.d - a.d || a.o - b.o).slice(0, 5)
  const col = (title, list, bg) => `<div style="flex:1;min-width:0;background:${bg};display:flex;flex-direction:column;padding:18px 26px 14px"><div style="font-family:${DISPLAY};font-size:76px;line-height:1.15;text-align:center">${title}</div>${list.map((x) => `<div style="flex:1;min-height:0;display:flex;align-items:center;gap:18px;border-top:2px solid rgba(255,255,255,.22)">${crest(ctx, x.club, 104)}<div style="flex:1;min-width:0">${print(x.name, 60)}<div style="font-size:28px;line-height:1.3">ضد ${esc(x.vs)}</div></div></div>`).join('')}</div>`
  return shirtCard({ kit: NIGHT, label: data.label, bottom: 0, body: `<div style="flex-shrink:0;padding-bottom:14px">${print('مين ماتشه سهل؟', 160)}</div><div style="flex:1;min-height:0;display:flex;gap:8px;${flush}">${col('أسهل ماتشات', easy, '#11683C')}${col('أصعب ماتشات', hard, '#96122A')}</div>` })
}
