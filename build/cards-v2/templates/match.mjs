/** The match-day preview and the deadline story. Approved designs Preview and DeadlineStory, 2026-12-16 canvas. */

import { STORY, T, esc, feedShell, logo } from '../theme.mjs'
import { clockTime, crest } from './parts.mjs'

const NUM = 'font-variant-numeric:tabular-nums'
const GOLD = `linear-gradient(150deg,${T.goldLight},${T.gold})`

/* ── preview ── */

const RESULT = { W: { word: 'ف', color: T.up }, D: { word: 'ت', color: T.dim }, L: { word: 'خ', color: T.down } }

const formCell = (form) =>
  `<span style="display:flex;justify-content:center;gap:14px">${form.map((r) => `<span style="width:52px;height:52px;border-radius:14px;background:${T.surface2};color:${RESULT[r].color};font-size:30px;font-weight:800;display:flex;align-items:center;justify-content:center">${RESULT[r].word}</span>`).join('')}</span>`

const numberCell = (n) => `<span style="text-align:center;font-size:44px;font-weight:800;${NUM}">${esc(n)}</span>`

function row(label, home, away, isLast) {
  return `<div style="display:grid;grid-template-columns:minmax(0,1fr) 240px minmax(0,1fr);align-items:center;height:112px;${isLast ? '' : `border-bottom:2px solid ${T.line}`}">${home}<span style="text-align:center;font-size:28px;color:${T.dim}">${esc(label)}</span>${away}</div>`
}

export function preview(data, ctx) {
  const { home, away } = data
  const team = (side) => `<div style="width:340px;display:flex;flex-direction:column;align-items:center;gap:18px">${crest(ctx, side.club, 200)}<span style="font-size:48px;font-weight:800;text-align:center;line-height:1.25">${esc(side.name)}</span></div>`
  const rows = [
    ...(home.position && away.position ? [['الترتيب', numberCell(home.position), numberCell(away.position)]] : []),
    ['النقط', numberCell(home.points), numberCell(away.points)],
    ...(home.form && away.form ? [['آخر 3 ماتشات', formCell(home.form), formCell(away.form)]] : []),
  ]
  const guess = `<span style="width:116px;height:136px;border-radius:18px;background:${GOLD};color:${T.goldInk};font-size:80px;font-weight:800;display:flex;align-items:center;justify-content:center">؟</span>`
  return feedShell({
    tag: 'قبل الماتش',
    label: data.when,
    body: `<div style="flex:1;display:flex;flex-direction:column;justify-content:space-evenly;gap:32px">
      <div style="display:flex;align-items:center;justify-content:space-between">${team(home)}<span style="font-size:64px;font-weight:800;color:${T.decor}">×</span>${team(away)}</div>
      <div style="background:${T.surface};border-radius:24px;padding:8px 36px">${rows.map((r, i) => row(...r, i === rows.length - 1)).join('')}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:24px;background:${T.surface};border-radius:24px;padding:30px 40px;border-top:6px solid ${T.gold}">
        <div style="display:flex;flex-direction:column;gap:10px"><span style="font-size:48px;font-weight:800">توقع النتيجة</span><span style="font-size:28px;color:${T.dim}">اكتب توقعك في الكومنت</span></div>
        <div dir="ltr" style="display:flex;align-items:center;gap:16px">${guess}<span style="font-size:44px;font-weight:800;color:${T.decor}">–</span>${guess}</div>
      </div>
    </div>`,
  })
}

/* ── deadline story ── */

/** Facebook draws its own controls over the top and bottom of a story, so both stay empty. */
const STORY_SAFE = '260px 72px 320px'

export function deadlineStory(data) {
  return `<div dir="rtl" style="width:${STORY.w}px;height:${STORY.h}px;box-sizing:border-box;position:relative;overflow:hidden;background:${T.bg};color:${T.text};font-family:Alexandria,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:60px;padding:${STORY_SAFE}">
  <div aria-hidden="true" style="position:absolute;width:1500px;height:1500px;border-radius:50%;border:2px solid rgba(201,17,43,0.18);left:-210px;top:210px"></div>
  <div style="position:relative">${logo(120)}</div>
  <span style="position:relative;padding:14px 32px;border-radius:999px;background:rgba(201,17,43,0.16);color:${T.liveText};font-size:40px;font-weight:700">${esc(data.label)}</span>
  <div style="position:relative;font-size:120px;font-weight:800;line-height:1.25;text-align:center">فاضل<br>${esc(data.left)}</div>
  <div style="position:relative">${clockTime(data.time, 230)}</div>
  <div style="position:relative;font-size:44px;color:${T.dim};text-align:center">النهارده · قبل أول ماتش بساعة</div>
  <div style="position:relative;padding:28px 64px;border-radius:24px;background:${GOLD};color:${T.goldInk};font-size:52px;font-weight:800">ظبّط تشكيلتك</div>
</div>`
}
