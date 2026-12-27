/** The round: its fixtures, its deadline, its results, and the people who won it. */

import { DISPLAY, SIDE, esc, shirtCard } from '../theme.mjs'
import { NAVY, clubKit, pair, plain } from '../kits.mjs'
import { NUM, counted, crest, facts, ltr, player, print, scarf, split, standing, title } from './parts.mjs'

const count = (n, one, twoWord, many) => (n === 1 ? one : n === 2 ? twoWord : `${n} ${many}`)

/* ── a day of matches ── */

function day(data, ctx, { tag, sub, middle }) {
  const n = data.fixtures.length
  const gap = n > 6 ? 10 : 18
  const height = Math.min({ 1: 330, 2: 270 }[n] ?? 190, Math.floor((760 - gap * (n - 1)) / n))
  const rows = data.fixtures.map((f) => {
    const [home, away] = pair(f.home, f.away)
    return scarf(ctx, { right: { club: f.home, name: f.homeName, kit: home }, left: { club: f.away, name: f.awayName, kit: away }, middle: middle(f, height), height })
  })
  return shirtCard({
    kit: NAVY, tag, label: data.gameweek,
    body: `<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:30px;flex-shrink:0"><div style="flex:1;min-width:0">${print(data.day, 210, 'line-height:1')}</div><div style="text-align:left;font-size:36px;line-height:1.5;padding-bottom:26px"><div>${esc(data.date)}</div><div style="color:${NAVY.pop}">${esc(sub)}</div></div></div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:${gap}px">${rows.join('')}</div>`,
  })
}

export const results = (data, ctx) => day(data, ctx, {
  tag: 'النتايج', sub: count(data.fixtures.length, 'الماتش خلص', 'الماتشين خلصوا', 'ماتشات خلصت'),
  middle: (f, h) => ltr(`${esc(f.awayScore)}<span style="font-size:.6em;opacity:.6;padding:0 14px">-</span>${esc(f.homeScore)}`, `font-family:${DISPLAY};font-size:${Math.min(116, h * 0.72)}px;line-height:1;display:flex;align-items:center;${NUM}`),
})

/* ── the league ── */

/** Every club is a row of the one table, the leader too (the owner's call, 27 Dec 2026): his row wears his colours. */
export function table(data, ctx) {
  const cols = 'display:grid;grid-template-columns:64px 72px minmax(0,1fr) 90px 110px 120px;align-items:center;gap:0 14px'
  const num = (v, size, style = '') => ltr(esc(v), `text-align:center;font-family:${DISPLAY};font-size:${size}px;line-height:1;${NUM};${style}`)
  const row = (r, i) => {
    const isLeader = i === 0
    const k = isLeader ? clubKit(r.club) : NAVY
    const look = isLeader ? `flex:1.3;margin:0 -${SIDE}px;padding:0 ${SIDE}px;background:${k.ground};color:${k.ink}` : `flex:1;${i > 1 ? 'border-top:2px solid rgba(255,255,255,.16)' : ''}`
    const soft = isLeader ? '' : 'opacity:.8'
    return `<div data-row="club" style="${cols};${look}">${num(r.rank, 48, soft)}${crest(ctx, r.club, isLeader ? 76 : 62)}<div>${print(r.name, isLeader ? 64 : 52)}</div>${num(r.played, 40, soft)}${num(r.gd, 40, soft)}${num(r.pts, isLeader ? 76 : 60, `color:${k.pop}`)}</div>`
  }
  return shirtCard({
    kit: NAVY, tag: 'جدول الدوري', label: data.label, bottom: 14,
    body: `<div style="flex-shrink:0;padding-bottom:26px">${print('ترتيب الدوري', 132, 'line-height:1.05')}</div>
      <div style="${cols};font-size:28px;height:58px;flex-shrink:0;opacity:.85"><span></span><span></span><span>النادي</span><span style="text-align:center">لعب</span><span style="text-align:center">فرق</span><span style="text-align:center">نقط</span></div>
      <div style="flex:1;min-height:0;display:flex;flex-direction:column">${data.rows.map(row).join('')}</div>`,
  })
}

export function playerOfRound(data, ctx) {
  const k = plain(clubKit(data.club))
  return shirtCard({
    kit: k, tag: 'نجم الجولة', label: data.label,
    under: `<div style="position:absolute;top:450px;right:${SIDE}px;text-align:center;font-family:${DISPLAY};color:${k.pop};line-height:.84">${ltr(esc(data.points), 'font-size:560px;letter-spacing:-.02em')}<div style="font-size:84px;line-height:1;margin-top:-34px">${counted(data.points, 'نقطة')}</div></div>${standing(ctx, data, 620, 'left:-20px')}`,
    body: `${print(data.name, 250, 'line-height:1')}<div style="margin-top:auto;display:flex;align-items:center;gap:22px">${crest(ctx, data.club, 130)}<div style="font-size:40px;font-weight:700;line-height:1.4">${esc(data.clubName)}<br>${esc(data.pos)}</div></div>`,
  })
}

/** Men in order, each on his own club's colours: the first one gets the room. */
export function ranked(ctx, rows, { unit = 'نقطة', first = 330 }) {
  const [top, ...rest] = rows
  const strip = (p, height, big) => {
    const k = clubKit(p.club)
    return `<div style="${big ? `height:${height}px;flex-shrink:0` : 'flex:1;min-height:0'};margin:0 -${SIDE}px;padding:0 ${SIDE}px;background:${k.ground};color:${k.ink};display:flex;align-items:flex-end;gap:${big ? 34 : 26}px">
      <div style="align-self:flex-end;margin-bottom:-2px">${player(ctx, p, big ? 330 : height, { tile: 'transparent', radius: 0 })}</div>
      <div style="flex:1;min-width:0;align-self:center">${print(p.name, big ? 104 : 60)}${facts([p.clubName, p.pos], `font-size:${big ? 36 : 28}px;line-height:1.35`)}</div>
      <div style="align-self:center;text-align:center;font-family:${DISPLAY};line-height:.95;color:${k.pop}">${ltr(esc(p.points), `font-size:${big ? 230 : 100}px;${NUM}`)}${big ? `<div style="font-size:46px;line-height:1">${counted(p.points, unit)}</div>` : ''}</div></div>`
  }
  return `<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;margin-bottom:-24px">${strip(top, first, true)}${rest.map((p) => strip(p, 126, false)).join('')}</div>`
}

export function topPlayers(data, ctx) {
  const rows = data.rows.map((r) => ({ ...r, pos: split(r.meta)[0], clubName: split(r.meta)[1] }))
  return shirtCard({ kit: NAVY, tag: 'أعلى نقط', label: data.label, body: `${title(`أكتر ${data.rows.length} جابوا نقط`, '', 136)}<div style="height:18px"></div>${ranked(ctx, rows, {})}` })
}
