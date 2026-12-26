/** The posts added on 2026-12-26: points after a match, a club's absentees, official news, the question, the round's leaders, the market. */

import { DISPLAY, HEM, SIDE, esc, shirtCard } from '../theme.mjs'
import { NIGHT, clubKit, plain } from '../kits.mjs'
import { crest, ltr, print } from './parts.mjs'

const FLOOR = 1350 - HEM
const YELLOW = '#FFD24A'
const INK = '#17181C'
const RATIO = 600 / 576
const STAMP = { INJURED: ['مصاب', '#FFFFFF', '#C4142B'], SUSPENDED: ['موقوف', '#111216', '#FFFFFF'], DOUBTFUL: ['مشكوك فيه', '#FFC93C', INK] }

const big = (v, size, style = '') => ltr(esc(v), `font-family:${DISPLAY};font-size:${size}px;line-height:.86;font-variant-numeric:tabular-nums;${style}`)
const man = (ctx, p, w, style) => { const src = p.photo && ctx.cutout(p.photo); return src ? `<img src="${esc(src)}" alt="" style="position:absolute;width:${w}px;height:${Math.round(w * RATIO)}px;${style}">` : '' }
const box = (style, inner) => `<div style="position:absolute;${style}">${inner}</div>`
const solid = (k) => (k.ink === '#FFFFFF' ? k.deep : INK)

/* ── a club's absentees ── */

export function clubAbsent(d, ctx) {
  const k = plain(clubKit(d.club))
  const isWhite = clubKit(d.club).pattern === 'hoops'
  const from = 372
  const rows = d.rows.slice(0, 4)
  const tall = Math.floor((FLOOR - from) / rows.length)
  const cloth = (i) => (isWhite ? ['#FFFFFF', '#ECEDEF'] : [k.deep, k.ground])[i % 2]
  const row = (p, i) => {
    const [word, bg, ink] = isWhite && p.status === 'INJURED' ? ['مصاب', '#C4142B', '#fff'] : STAMP[p.status]
    return `<div style="position:absolute;inset-inline:0;top:${from + i * tall}px;height:${tall}px;background:${cloth(i)};color:${k.ink};overflow:hidden">${man(ctx, p, Math.min(300, tall + 34), 'right:24px;top:12px')}
      <div style="position:absolute;right:348px;left:290px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">${print(p.name, 96, 'line-height:1.1')}<div style="font-size:36px;font-weight:700">${esc(p.why)}</div></div>
      <div style="position:absolute;left:36px;width:230px;top:50%;transform:translateY(-50%);background:${bg};color:${ink};border-radius:12px;text-align:center;font-family:${DISPLAY};font-size:62px;line-height:1.1;padding:12px 0 4px">${word}</div></div>`
  }
  const head = isWhite ? { ...k, ground: k.trim, ink: '#FFFFFF' } : k
  return shirtCard({ kit: { ...head, pattern: 'plain', hem: isWhite ? ['#16181D', '#fff'] : [INK, '#fff'] }, label: d.label, top: 136, body: `<div style="height:210px;display:flex;align-items:center;gap:32px">${crest(ctx, d.club, 200)}<div style="flex:1;min-width:0">${print(`غيابات ${d.clubName}`, 150)}</div></div>`, under: rows.map(row).join('') })
}

/* ── official news ── */

export function news(d, ctx) {
  const k = plain(clubKit(d.club))
  const src = (d.photo && ctx.full(d.photo)) || (d.photo && ctx.cutout(d.photo))
  return shirtCard({
    kit: k, label: 'رسمي', body: '',
    under: `${src ? `<img src="${esc(src)}" alt="" style="position:absolute;left:-44px;bottom:${HEM + 300}px;height:792px;width:auto">` : ''}
      ${box(`right:${SIDE}px;top:190px;width:470px`, `${crest(ctx, d.club, 190)}`)}
      ${box(`right:${SIDE}px;top:470px;width:500px`, d.name.split(' ').map((w) => print(w, 168, 'line-height:.98')).join(''))}
      ${box(`inset-inline:0;bottom:${HEM}px;height:304px;background:${solid(k)};color:#fff;padding:26px ${SIDE}px 0`, `${print(d.headline, 158, 'line-height:1.05')}<div data-fit style="font-size:42px;font-weight:700;margin-top:10px">${esc(d.detail)}</div>`)}`,
  })
}

/* ── the question of the day ── */

export function question(d, ctx) {
  const k = plain(clubKit(d.club))
  const side = (word, bg, ink, edge) => box(`${edge}:0;width:540px;bottom:${HEM}px;height:270px;background:${bg};color:${ink};display:flex;align-items:center;justify-content:center;font-family:${DISPLAY};font-size:150px;padding-top:24px`, word)
  return shirtCard({
    kit: k, label: 'رأيك إيه؟', top: 176,
    body: `<div style="display:flex;justify-content:center">${crest(ctx, d.club, 290)}</div><div style="margin-top:34px;text-align:center">${d.lines.map((l) => print(l, 210, 'line-height:1.04')).join('')}</div>`,
    under: side('مع', '#FFFFFF', INK, 'right') + side('ضد', INK, '#FFFFFF', 'left'),
  })
}

/* ── the round's leaders so far ── */

export function leaders(d) {
  const from = 336
  const [first, ...rest] = d.rows.slice(0, 5)
  const lead = 250
  const tall = Math.floor((FLOOR - from - lead) / rest.length)
  const row = (p, y, h, bg, ink, size) => `<div style="position:absolute;inset-inline:0;top:${y}px;height:${h}px;background:${bg};color:${ink};display:flex;align-items:center;gap:34px;padding:0 ${SIDE}px"><span style="width:${size * 0.9}px;text-align:center">${big(p.rank, size * 1.25)}</span><div style="flex:1;min-width:0;text-align:right">${print(p.name, size, 'line-height:1.12')}<div data-fit style="font-size:32px;font-weight:600">${esc(p.team)}</div></div><div style="text-align:center">${big(p.points, size * 1.6)}</div></div>`
  return shirtCard({ kit: NIGHT, label: d.label, top: 130, body: print('متصدرين الجولة', 172, 'line-height:1.05'), under: row(first, from, lead, YELLOW, INK, 104) + rest.map((p, i) => row(p, from + lead + i * tall, tall, i % 2 ? '#0B1634' : '#14234B', '#FFFFFF', 70)).join('') })
}

/* ── bought and sold ── */

export function market(d, ctx) {
  const from = 330
  const head = 116
  const tall = Math.floor((FLOOR - from - head) / 4)
  const arrow = (up) => `<svg width="64" height="64" viewBox="0 0 24 24" aria-hidden="true" style="flex-shrink:0;${up ? '' : 'transform:rotate(180deg)'}"><path d="M12 2 22 13H16V22H8V13H2Z" fill="#fff"></path></svg>`
  const col = (word, up, rows, edge, [a, b]) => `<div style="position:absolute;${edge}:0;width:540px;top:${from}px;bottom:${HEM}px;color:#fff;background:${a}"><div style="height:${head}px;display:flex;align-items:center;justify-content:center;gap:18px;background:${b}"><span style="font-family:${DISPLAY};font-size:86px;line-height:1.1;padding-top:12px">${word}</span>${arrow(up)}</div>
    ${rows.slice(0, 4).map((p, i) => `<div style="position:relative;height:${tall}px;overflow:hidden;background:${i % 2 ? 'rgba(0,0,0,.14)' : 'transparent'}">${man(ctx, p, tall + 14, 'right:8px;top:10px')}<div style="position:absolute;right:${tall + 34}px;left:22px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">${print(p.name, 66, 'line-height:1.12')}<div style="display:flex;align-items:center;gap:12px;font-size:30px;font-weight:700">${crest(ctx, p.club, 48)}<span>${esc(p.clubName)}</span></div></div></div>`).join('')}</div>`
  return shirtCard({ kit: NIGHT, label: d.label, top: 130, body: print('المدربين بيعملوا إيه؟', 150, 'line-height:1.1'), under: col('اشتروا', true, d.bought, 'right', ['#0C7A43', '#095F34']) + col('باعوا', false, d.sold, 'left', ['#B5172C', '#8E0F21']) })
}
