/** The round: its fixtures, its deadline, its results, and the people who won it. */

import { DISPLAY, STORY, esc, shirtCard } from '../../theme.mjs'
import { GOLD, NAVY, NIGHT, clubKit } from '../../kits.mjs'
import { matchRow, value } from './block.mjs'
import { board, counted, crest, lamps, ltr, print, split, title } from './parts.mjs'

/* ── a day of matches ── */

function day(data, ctx, { tag, sub, middle }) {
  const n = data.fixtures.length
  const gap = n > 6 ? 10 : 20
  const height = Math.min({ 1: 300, 2: 250 }[n] ?? 180, Math.floor((770 - gap * (n - 1)) / n))
  return shirtCard({
    kit: NAVY, tag, label: data.gameweek,
    body: `<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:30px;flex-shrink:0"><div style="flex:1;min-width:0">${print(data.day, 210, 'line-height:1')}</div><div style="text-align:left;font-size:36px;line-height:1.5;padding-bottom:26px"><div>${esc(data.date)}</div><div style="color:${NAVY.pop}">${esc(sub)}</div></div></div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:${gap}px">${data.fixtures.map((f) => matchRow(ctx, f, { height, middle: middle(f, height) })).join('')}</div>`,
  })
}

/* ── the deadline, on the fourth official's board ── */

const deadlineBoard = (time, dot, style = '') => {
  const [digits, half = ''] = String(time).split(' ')
  return board(ltr(`${lamps(digits, '#FF3B30', dot)}<span style="font-family:${DISPLAY};font-size:${dot * 5}px;line-height:1;color:#FF3B30">${esc(half)}</span>`, 'display:flex;align-items:flex-end;justify-content:center;gap:28px'), style)
}

export function buildUp(data, ctx) {
  const n = data.fixtures.length
  const rows = data.fixtures.map((f) => matchRow(ctx, f, { on: NAVY, height: Math.min(80, Math.floor(610 / n) - 8), middleWidth: 50, middle: `<span style="font-family:${DISPLAY};font-size:32px;opacity:.5">×</span>` }))
  return shirtCard({
    kit: NIGHT, tag: 'الجولة الجاية', label: '', hemText: 'جهّز فريقك',
    body: `${print(`${data.gameweek} قربت`, 150, 'line-height:1.05')}
      ${board(`<div style="flex:1;min-width:0">${print('الديدلاين', 66, 'color:#FF6A60')}<div style="font-size:36px;line-height:1.4">${esc(data.deadlineDay)}</div></div>${ltr(`${lamps(data.deadlineTime.split(' ')[0], '#FF3B30', 14)}<span style="font-family:${DISPLAY};font-size:60px;line-height:1;color:#FF3B30">${esc(data.deadlineTime.split(' ')[1])}</span>`, 'display:flex;align-items:flex-end;gap:18px')}`, 'padding:28px 40px;display:flex;align-items:center;gap:24px;margin-top:10px')}
      <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px">${rows.join('')}</div>`,
  })
}

export function deadline(data) {
  const [first, ...rest] = data.title.split(' ')
  return shirtCard({
    kit: NIGHT, tag: 'الديدلاين', label: data.label, hemText: 'ظبّط تشكيلتك',
    body: `<div style="flex:1;display:flex;flex-direction:column;justify-content:space-evenly">
      <div>${print(first, 190, 'line-height:.95;text-align:center')}${print(rest.join(' '), 330, 'line-height:.95;text-align:center;color:#FF4D5E')}</div>
      ${deadlineBoard(data.time, 25, 'padding:54px 20px')}
      <div style="font-size:40px;font-weight:700;text-align:center;line-height:1.5">${esc(data.day)}<br>قبل أول ماتش بساعة</div></div>`,
  })
}

export function deadlineStory(data) {
  return shirtCard({
    kit: NIGHT, size: STORY, strip: false, lineTop: 262, top: 390, bottom: 340, tag: data.label, label: '',
    body: `<div style="flex:1;display:flex;flex-direction:column;justify-content:space-between">
      <div>${print('فاضل', 210, 'line-height:.95;text-align:center')}${print(data.left, 350, 'line-height:.95;text-align:center;color:#FF4D5E')}</div>
      ${deadlineBoard(data.time, 25, 'padding:44px 20px')}
      <div style="font-size:44px;text-align:center">النهارده قبل أول ماتش بساعة</div>
      <div style="align-self:center;background:${GOLD.ground};color:${GOLD.ink};border-radius:24px;padding:28px 70px 16px;font-family:${DISPLAY};font-size:78px;line-height:1.1">ظبّط تشكيلتك</div></div>`,
  })
}

const STEP = { 1: 620, 2: 470, 3: 380 }

/** Three steps in the managers' own clubs' colours; the height says the place. */
export function podium(data, ctx) {
  const spots = data.spots.map((s) => {
    const first = s.place === 1
    const k = s.club ? clubKit(s.club) : GOLD
    const [bg, ink] = [k.pattern === 'hoops' ? '#FFFFFF' : k.ground, k.ink]
    return `<div style="flex:${first ? 1.16 : 1};min-width:0;text-align:center"><div style="padding:0 6px 20px">${s.club ? `<div style="display:flex;justify-content:center">${crest(ctx, s.club, first ? 130 : 100)}</div>` : ''}<div style="margin-top:14px">${print(s.team, first ? 66 : 54)}</div><div data-fit style="font-size:28px;line-height:1.4;opacity:.8">${esc(s.manager)}</div></div>
      <div style="height:${STEP[s.place]}px;background:${bg};color:${ink};border-radius:26px 26px 0 0;padding-top:34px">${value(s.points, first ? 190 : 150, 'display:block')}<div style="font-family:${DISPLAY};font-size:44px;line-height:1">${counted(s.points, 'نقطة')}</div><div style="font-size:36px;font-weight:700;margin-top:22px">${['', 'الأول', 'التاني', 'التالت'][s.place]}</div></div></div>`
  })
  return shirtCard({
    kit: NAVY, tag: 'منصة الجولة', label: data.label,
    body: `${title('أعلى 3 في الجولة', '', 150)}<div style="flex:1;min-height:0;display:flex;align-items:flex-end;gap:18px;margin-bottom:-34px">${spots.join('')}</div>`,
  })
}
