/** A match, before, during and after: preview, line-up, goal, penalty missed, red card, half time and full time. */

import { DISPLAY, SIDE, esc, shirtCard } from '../theme.mjs'
import { GOLD, NAVY, NIGHT, clubKit, pair, plain } from '../kits.mjs'
import { crest, facts, ltr, player, print, split, standing } from './parts.mjs'

const digit = (n, size, style = '') => ltr(esc(n), `display:block;font-family:${DISPLAY};font-size:${size}px;line-height:.86;${style}`)
/** A word on the seam between two shirts, like a match-day patch. */
const patch = (html, style = '') => `<div style="align-self:center;background:${NAVY.deep};color:#fff;font-family:${DISPLAY};font-size:46px;line-height:1.2;padding:10px 34px 6px;border-radius:14px;white-space:nowrap;${style}">${html}</div>`
/** Edge-to-edge strip at the bottom of the body, sitting on the hem. */
const strip = (k, inner, height) => `<div style="position:absolute;inset-inline:0;bottom:-34px;height:${height}px;background:${k.ground};color:${k.ink};display:flex;align-items:center;gap:28px;padding:0 ${SIDE}px">${inner}</div>`

/* ── goal ── */

export function goal(data, ctx) {
  const own = data.kind === 'own'
  const kit = plain(clubKit(data[data.side]))
  const [home, away] = pair(data.home, data.away)
  // An own goal: the scorer is not one of theirs, so his shirt must not melt into the ground.
  const other = data.side === 'home' ? away : home.ground === kit.ground ? away : home
  const names = String(data.scorer.name).split(' ')
  const nameSize = data.assist ? 84 : 104
  const mark = (side) => (side === data.side ? kit.pop : 'inherit')
  const score = `<div style="display:flex;align-items:center;justify-content:center;gap:34px;margin-top:6px">${crest(ctx, data.home, 150)}
    ${ltr(`<span style="color:${mark('away')}">${esc(data.awayScore)}</span><span style="opacity:.55;font-size:.6em;padding:0 22px">-</span><span style="color:${mark('home')}">${esc(data.homeScore)}</span>`, `font-family:${DISPLAY};font-size:220px;line-height:1;display:flex;align-items:center`)}${crest(ctx, data.away, 150)}</div>`
  const points = data.points
    ? `<div style="display:inline-flex;align-items:baseline;gap:14px;background:${kit.pop};color:${kit.pop === kit.ink ? kit.ground : kit.deep};border-radius:18px;padding:${data.assist ? 8 : 12}px 30px ${data.assist ? 0 : 4}px;font-family:${DISPLAY};line-height:1">${ltr(esc(data.points), 'font-size:92px')}<span style="font-size:46px">نقاط</span></div>`
    : ''
  const assist = data.assist
    ? `<div style="display:flex;align-items:center;gap:16px;font-size:34px;font-weight:700">${player(ctx, data.assist, 92, { tile: 'rgba(0,0,0,.25)', radius: 14 })}<span>أسيست ${esc(data.assist.name)}</span>${data.assist.points ? ltr(esc(data.assist.points), `font-family:${DISPLAY};font-size:48px`) : ''}</div>`
    : ''
  return shirtCard({
    kit,
    live: true,
    tag: `مباشر د ${data.minute}`,
    label: data.gameweek,
    under: standing(ctx, data.scorer, 500, 'left:0', data.scorer.club === data[data.side] ? undefined : other),
    body: `<div data-fit style="font-family:${DISPLAY};font-size:${own ? 250 : data.assist ? 400 : 430}px;line-height:.93;text-align:center">${own ? 'هدف عكسي' : 'جوووول'}</div>
      ${score}
      <div style="font-size:38px;font-weight:700;text-align:center;margin-top:4px">${esc(data.line)}</div>
      <div style="margin-top:auto;width:500px;display:flex;flex-direction:column;align-items:flex-start;gap:10px;margin-bottom:-14px">
        <div style="width:100%">${names.length === 2 ? names.map((w) => print(w, nameSize, 'line-height:1')).join('') : print(data.scorer.name, 100)}</div>
        ${facts(split(data.scorer.meta), `font-size:34px;margin-top:${data.assist ? 0 : 12}px`)}${points}${assist}</div>`,
  })
}

/* ── two sides of one match ── */

const side = (ctx, { club, name, kit, badge = 250 }, inner) => `<div style="flex:1;min-width:0;color:${kit.ink};display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;padding:0 24px">${crest(ctx, club, badge)}<div style="width:100%">${print(name, 76)}</div>${inner}</div>`

function two(data, ctx, inner, badge) {
  const [home, away] = pair(data.home, data.away)
  return { home, away, html: `<div style="display:flex;margin:0 -${SIDE}px">${side(ctx, { club: data.home, name: data.homeName, kit: home, badge }, inner('home', home))}${side(ctx, { club: data.away, name: data.awayName, kit: away, badge }, inner('away', away))}</div>` }
}

export function fullTime(data, ctx) {
  const most = Math.max(data.homeGoals.length, data.awayGoals.length)
  // A rout needs the room for its scorers, so the figures and badges step down.
  const [size, figure, badge] = most > 5 ? [27, 270, 150] : most > 3 ? [30, 330, 190] : [37, 500, 250]
  const scorers = (goals) => goals.map((g) => `<div data-row="scorer" style="display:flex;gap:14px;align-items:baseline;text-align:right;font-size:${size}px;line-height:1.3">${ltr(esc(g.minute), `font-family:${DISPLAY};font-size:${size + 8}px;min-width:74px;text-align:right`)}<div style="flex:1;min-width:0;font-weight:700">${esc(g.name)}${g.note ? ` (${esc(g.note)})` : ''}${g.assist ? `<div style="font-size:${size - 8}px;font-weight:600;opacity:.85">أسيست ${esc(g.assist)}</div>` : ''}</div></div>`).join('')
  const m = two(data, ctx, (s) => `${digit(data[`${s}Score`], figure)}<div style="display:flex;flex-direction:column;gap:12px;align-self:stretch;padding:0 20px">${scorers(data[`${s}Goals`])}</div>`, badge)
  const goalless = data.homeScore + data.awayScore === 0
  return shirtCard({ kit: most > 3 ? plain(m.home) : m.home, left: most > 3 ? plain(m.away) : m.away, tag: 'نهاية المباراة', label: data.gameweek, body: `<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:36px">${m.html}${goalless ? patch('ماتش من غير أهداف') : ''}</div>` })
}

export function halfTime(data, ctx) {
  const m = two(data, ctx, (s) => digit(data[`${s}Score`], 400, 'margin-top:6px'))
  return shirtCard({
    kit: m.home, left: m.away, tag: 'الشوط الأول', label: data.gameweek,
    body: `<div style="padding-top:26px">${m.html}</div>${patch('بين الشوطين', 'margin-top:26px')}${strip(NIGHT, `<div style="flex:1;min-width:0">${print('مين أحسن لاعب في الشوط الأول؟', 66)}</div>`, 140)}`,
  })
}

const FORM = { W: ['ف', '#1FA85B', '#fff'], D: ['ت', '#8D949E', '#fff'], L: ['خ', '#D7263D', '#fff'] }
const formRow = (form) => `<div style="display:flex;gap:10px;justify-content:center">${form.map((r) => `<span style="width:60px;height:60px;border-radius:12px;background:${FORM[r][1]};color:${FORM[r][2]};border:3px solid rgba(255,255,255,.85);font-family:${DISPLAY};font-size:36px;line-height:58px">${FORM[r][0]}</span>`).join('')}</div>`

export function preview(data, ctx) {
  const [day] = split(data.when)
  const flat = { home: data.home.club, homeName: data.home.name, away: data.away.club, awayName: data.away.name }
  const m = two(flat, ctx, () => '')
  const value = (v) => ltr(esc(v), `font-family:${DISPLAY};font-size:84px;line-height:1`)
  const row = (label, a, b) => `<div style="display:grid;grid-template-columns:1fr 210px 1fr;align-items:center;text-align:center;margin:0 -${SIDE - 16}px"><div style="color:${m.home.ink}">${a}</div><div style="background:${NAVY.deep};color:#fff;border-radius:12px;font-size:30px;padding:10px 0">${esc(label)}</div><div style="color:${m.away.ink}">${b}</div></div>`
  const rows = [
    ...(data.home.position && data.away.position ? [row('الترتيب', value(data.home.position), value(data.away.position))] : []),
    row('النقط', value(data.home.points), value(data.away.points)),
    ...(data.home.form && data.away.form ? [row('آخر 3 ماتشات', formRow(data.home.form), formRow(data.away.form))] : []),
  ]
  const box = `<span style="width:104px;height:124px;border-radius:16px;background:${GOLD.ground};color:${GOLD.ink};font-family:${DISPLAY};font-size:92px;line-height:136px;text-align:center">؟</span>`
  return shirtCard({
    kit: m.home, left: m.away, tag: 'ماتش اليوم', label: data.gameweek ?? '',
    body: `<div style="padding-top:20px">${m.html}</div>${patch(`<span style="display:flex;gap:26px;align-items:baseline"><span>${esc(day)}</span>${ltr(esc(data.time), `color:${GOLD.ground}`)}</span>`, 'margin-top:20px')}
      <div style="display:flex;flex-direction:column;gap:20px;margin-top:34px">${rows.join('')}</div>
      ${strip(NIGHT, `<div style="flex:1;min-width:0">${print('توقع النتيجة', 84)}</div>${ltr(`${box}<span style="font-family:${DISPLAY};font-size:60px">-</span>${box}`, 'display:flex;align-items:center;gap:16px')}`, 170)}`,
  })
}

/* ── the referee's cards ── */

const lost = (points, word) => `<div style="display:inline-flex;align-items:baseline;gap:14px;font-family:${DISPLAY};line-height:1">${ltr(esc(points), 'font-size:150px')}<span style="font-size:58px">${esc(word)}</span></div>`

/** A goal seen from the spot, and the ball going over it. */
const missedGoal = (ink) => `<svg width="1080" height="560" viewBox="0 0 1080 560" aria-hidden="true" style="position:absolute;top:150px;left:0"><g stroke="${ink}" fill="none"><g stroke-width="2.5" opacity=".38">${Array.from({ length: 15 }, (_, i) => `<path d="M${130 + i * 58.5} 200V560"></path>`).join('')}${Array.from({ length: 7 }, (_, i) => `<path d="M90 ${238 + i * 52}H990"></path>`).join('')}</g><path d="M82 560V200H998V560" stroke-width="20" stroke-linejoin="round"></path><path d="M560 540C470 380 330 190 214 96" stroke-width="7" stroke-dasharray="4 22" stroke-linecap="round"></path></g>
  <g transform="translate(176 66)"><circle r="54" fill="#fff" stroke="#14161A" stroke-width="5"></circle><path d="M0-24 23-7 14 20H-14L-23-7Z" fill="#14161A"></path><path d="M0-24V-52M23-7 49-17M14 20 31 44M-14 20-31 44M-23-7-49-17" stroke="#14161A" stroke-width="5"></path></g></svg>`

export function penaltyMiss(data, ctx) {
  const kit = plain(clubKit(data.player.club))
  return shirtCard({
    kit, live: true, tag: `مباشر د ${data.minute}`, label: data.gameweek,
    under: missedGoal(kit.ink) + standing(ctx, data.player, 470, 'left:20px'),
    body: `<div style="margin-top:250px">${print('ضربة جزاء', 176, `text-align:center;line-height:1;text-shadow:0 6px 0 ${kit.deep}`)}${print('ضايعة', 230, `text-align:center;line-height:.95;color:${kit.pop};text-shadow:0 6px 0 ${kit.deep}`)}</div>
      <div style="margin-top:auto;width:480px"><div>${print(data.player.name, 92)}</div>${facts(split(data.player.meta), 'font-size:34px')}<div style="margin-top:14px">${lost(data.points, 'نقطة')}</div><div style="font-size:32px;line-height:1.45">${esc(data.owners)}</div></div>`,
  })
}
