/**
 * The round's own posts: captain question, build-up, deadline, league table, shirt winner, podium,
 * player of the round, top players and team of the week. Ported from the 2026-12-16 canvas boards
 * Captain, BuildUp, Deadline, Table, Winner, Podium, PlayerOfRound, TopPlayers and TeamOfWeek.
 */

import { T, esc, feedShell, logo } from '../theme.mjs'
import { avatar, crest, heading, panel } from './parts.mjs'
import { pitch } from './pitch.mjs'

const NUM = 'font-variant-numeric:tabular-nums'

/* ── captain question ── */

export function captain(data, ctx) {
  const [hero, ...rest] = data.rows
  const sub = (p, size) =>
    `<div style="display:flex;align-items:center;gap:12px;font-size:${size}px;color:${T.dim}">${crest(ctx, p.club, size + 12)}${esc(p.clubName)}${p.against ? ` · ${esc(p.against)}` : ''}</div>`
  const form = (p, size, ink) =>
    `<div style="display:flex;flex-direction:column;align-items:center;gap:2px"><span style="font-size:${size}px;font-weight:800;color:${ink};${NUM};line-height:1">${esc(p.form)}</span><span style="font-size:22px;color:${T.dim}">الفورمة</span></div>`
  const top = `<div style="display:flex;align-items:center;gap:32px;background:${T.surface};border-radius:24px;padding:28px 32px">
    <div style="position:relative">${avatar(ctx, hero, 170, T.gold)}<span style="position:absolute;bottom:-4px;left:-4px;width:60px;height:60px;border-radius:50%;background:${T.gold};color:${T.goldInk};font-size:32px;font-weight:800;display:flex;align-items:center;justify-content:center">C</span></div>
    <div style="flex:1;display:flex;flex-direction:column;gap:10px"><div style="font-size:52px;font-weight:800">${esc(hero.name)}</div>${sub(hero, 28)}</div>
    ${form(hero, 72, T.goldLight)}
  </div>`
  const others = rest.map(
    (p) => `<div style="display:flex;align-items:center;gap:32px;background:${T.surface};border-radius:24px;padding:24px 32px">
      <div style="flex:1;display:flex;flex-direction:column;gap:8px"><div style="font-size:44px;font-weight:700">${esc(p.name)}</div>${sub(p, 26)}</div>
      ${form(p, 56, T.text)}
    </div>`,
  )
  return feedShell({
    tag: 'ترشيحات الكابتن',
    tone: 'tip',
    label: data.label,
    body: `${heading('مين يلبس\nالشارة؟')}<div style="display:flex;flex-direction:column;gap:24px">${top}${others.join('')}</div>`,
  })
}

/* ── build-up ── */

export function buildUp(data, ctx) {
  const rows = data.fixtures.map(
    (f) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) 40px minmax(0,1fr);align-items:center;height:68px;background:${T.surface};border-radius:16px;padding:0 18px">
      <div style="display:flex;align-items:center;gap:10px">${crest(ctx, f.home, 44)}<span style="font-size:26px;font-weight:700;white-space:nowrap">${esc(f.homeName)}</span></div>
      <span style="text-align:center;font-size:20px;color:${T.dim}">×</span>
      <div style="display:flex;align-items:center;gap:10px;justify-content:flex-end"><span style="font-size:26px;font-weight:700;white-space:nowrap">${esc(f.awayName)}</span>${crest(ctx, f.away, 44)}</div>
    </div>`,
  )
  return feedShell({
    tag: 'الجولة الجاية',
    label: data.gameweek,
    body: `<div style="font-size:96px;font-weight:800;line-height:1.2">${esc(data.gameweek)}<br>قربت</div>
      <div style="display:flex;align-items:center;justify-content:space-between;background:${T.surface};border-radius:24px;padding:28px 36px;border-top:8px solid ${T.live}">
        <div style="display:flex;flex-direction:column;gap:6px"><span style="font-size:28px;color:${T.liveText};font-weight:700">الديدلاين</span><span style="font-size:40px;font-weight:800">${esc(data.deadlineDay)}</span></div>
        <div style="display:flex;align-items:baseline;gap:12px"><span dir="ltr" style="font-size:88px;font-weight:800;line-height:1;${NUM}">${esc(data.deadlineTime)}</span><span style="font-size:32px;color:${T.dim}">${esc(data.deadlinePeriod)}</span></div>
      </div>
      <div style="flex:1;min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 20px;align-content:start">${rows.join('')}</div>
      <div style="display:flex;align-items:center;justify-content:center;gap:14px;height:88px;border-radius:20px;background:linear-gradient(150deg,${T.goldLight},${T.gold});color:${T.goldInk};font-size:36px;font-weight:800">جهّز فريقك على <span dir="ltr">fantasyeg.com</span></div>`,
  })
}

/* ── deadline ── */

const RING = 2 * Math.PI * 260

export function deadline(data) {
  const arc = Math.max(8, Math.round(RING * data.share))
  return feedShell({
    tag: 'الديدلاين',
    tone: 'live',
    label: data.label,
    body: `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:48px">
      <div style="font-size:88px;font-weight:800;text-align:center;line-height:1.2">${esc(data.title)}</div>
      <div style="position:relative;width:560px;height:560px">
        <svg width="560" height="560" viewBox="0 0 560 560" aria-hidden="true" style="position:absolute;inset:0">
          <circle cx="280" cy="280" r="260" fill="none" stroke="${T.surface2}" stroke-width="20"></circle>
          <circle cx="280" cy="280" r="260" fill="none" stroke="${T.live}" stroke-width="20" stroke-linecap="round" stroke-dasharray="${arc} ${Math.round(RING)}" transform="rotate(-90 280 280)"></circle>
        </svg>
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px">
          <div dir="ltr" style="font-size:170px;font-weight:800;line-height:1;${NUM}">${esc(data.time)}</div>
          <div style="font-size:44px;font-weight:700;color:${T.dim}">${esc(data.period)}</div>
        </div>
      </div>
      <div style="font-size:36px;font-weight:600;color:${T.dim}">${esc(data.day)} · قبل أول ماتش بساعة</div>
    </div>`,
  })
}

/* ── league table ── */

export function table(data, ctx) {
  const cols = 'display:grid;grid-template-columns:56px minmax(0,1fr) 80px 110px 100px;align-items:center'
  const head = `<div style="${cols};height:60px;font-size:22px;color:${T.dim};border-bottom:2px solid ${T.line}"><span>#</span><span>النادي</span><span style="text-align:center">لعب</span><span style="text-align:center">فرق</span><span style="text-align:center">نقط</span></div>`
  const rows = data.rows.map((r, i) => {
    const lead = i === 0
    return `<div style="${cols};height:86px;border-bottom:${i < data.rows.length - 1 ? `2px solid ${T.line}` : 'none'}">
      <span style="font-size:30px;font-weight:800;color:${lead ? T.goldLight : T.dim};${NUM}">${esc(r.rank)}</span>
      <div style="display:flex;align-items:center;gap:16px">${crest(ctx, r.club, 52)}<span style="font-size:34px;font-weight:700">${esc(r.name)}</span></div>
      <span style="text-align:center;font-size:30px;color:${T.dim};${NUM}">${esc(r.played)}</span>
      <span dir="ltr" style="text-align:center;font-size:30px;color:${T.dim};${NUM}">${esc(r.gd)}</span>
      <span style="text-align:center;font-size:40px;font-weight:800;color:${lead ? T.goldLight : T.text};${NUM}">${esc(r.pts)}</span>
    </div>`
  })
  return feedShell({
    tag: 'جدول الدوري',
    label: data.label,
    body: `${heading(data.title, data.sub, { size: 80 })}${panel(head + rows.join(''), 'display:flex;flex-direction:column;padding:8px 28px')}`,
  })
}

/* ── shirt winner ── */

const SHIRT = `<svg width="110" height="98" viewBox="0 0 360 320" aria-hidden="true"><path d="M120 10 L60 30 L0 90 L50 150 L80 125 L80 310 L280 310 L280 125 L310 150 L360 90 L300 30 L240 10 C230 45 210 60 180 60 C150 60 130 45 120 10 Z" fill="${T.gold}"></path></svg>`

export function winner(data, ctx) {
  const team = data.team ? `${esc(data.team)} · ` : ''
  return feedShell({
    tag: 'بطل الجولة',
    tone: 'tip',
    label: data.label,
    body: `<div style="display:flex;align-items:center;gap:28px">${SHIRT}
        <div style="flex:1;display:flex;flex-direction:column;gap:6px;min-width:0"><span style="font-size:60px;font-weight:800;line-height:1.2">${esc(data.name)}</span><span style="font-size:28px;color:${T.dim}">${team}وياخد تيشيرت ناديه</span></div>
        <div style="display:flex;flex-direction:column;align-items:center;padding:12px 26px;border-radius:18px;background:linear-gradient(150deg,${T.goldLight},${T.gold});color:${T.goldInk}"><span style="font-size:64px;font-weight:800;line-height:1;${NUM}">${esc(data.points)}</span><span style="font-size:22px;font-weight:700">نقطة</span></div>
      </div>
      ${pitch(ctx, data.lines)}`,
  })
}

/* ── podium ── */

const PODIUM_HEIGHT = { 1: 470, 2: 360, 3: 300 }

export function podium(data, ctx) {
  const spots = data.spots.map((s) => {
    const gold = s.place === 1
    const size = gold ? 140 : 110
    const badge = s.club
      ? crest(ctx, s.club, size)
      : `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">${logo(Math.round(size * 0.8))}</div>`
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:16px;text-align:center;min-width:0">
      ${badge}
      <div style="display:flex;flex-direction:column;gap:6px;width:100%"><span style="font-size:36px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.team)}</span><span style="font-size:24px;color:${T.dim};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.manager)}</span></div>
      <div style="width:100%;height:${PODIUM_HEIGHT[s.place]}px;border-radius:24px 24px 0 0;background:${gold ? `linear-gradient(170deg,${T.goldLight},${T.gold})` : T.surface};color:${gold ? T.goldInk : T.text};display:flex;flex-direction:column;align-items:center;gap:4px;padding-top:28px;box-sizing:border-box">
        <span style="font-size:96px;font-weight:800;line-height:1;${NUM}">${esc(s.points)}</span><span style="font-size:26px;font-weight:700">نقطة</span>
        <span style="margin-top:auto;margin-bottom:24px;font-size:64px;font-weight:800;opacity:0.35">${esc(s.place)}</span>
      </div>
    </div>`
  })
  return feedShell({
    tag: 'منصة الجولة',
    tone: 'tip',
    label: data.label,
    body: `${heading('أعلى 3 في الجولة', `أعلى نقط مدربين في ${data.label}`)}
      <div style="flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;align-items:end">${spots.join('')}</div>`,
  })
}

/* ── player of the round ── */

export function playerOfRound(data, ctx) {
  return feedShell({
    tag: 'نجم الجولة',
    tone: 'tip',
    label: data.label,
    body: `<div aria-hidden="true" style="position:absolute;width:1000px;height:1000px;border-radius:50%;border:2px solid rgba(231,178,73,0.2);left:40px;top:150px"></div>
      <div style="position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;text-align:center">
        ${avatar(ctx, data, 380, T.gold)}
        <div style="font-size:30px;font-weight:600;color:${T.dim}">${esc(data.pos)}</div>
        <div style="font-size:92px;font-weight:800;line-height:1.15">${esc(data.name)}</div>
        <div style="display:flex;align-items:center;gap:16px;font-size:36px;color:${T.dim}">${crest(ctx, data.club, 56)}${esc(data.clubName)}</div>
        <div style="display:flex;align-items:baseline;gap:14px;padding:18px 48px;border-radius:24px;background:linear-gradient(150deg,${T.goldLight},${T.gold});color:${T.goldInk}"><span style="font-size:120px;font-weight:800;line-height:1;${NUM}">${esc(data.points)}</span><span style="font-size:40px;font-weight:700">نقطة</span></div>
      </div>`,
  })
}

/* ── top players ── */

export function topPlayers(data, ctx) {
  const rows = data.rows.map((r, i) => {
    const ink = i < 3 ? T.goldLight : T.dim
    return `<div style="display:flex;align-items:center;gap:28px;height:140px;background:${T.surface};border-radius:24px;padding:0 32px">
      <span style="width:64px;font-size:44px;font-weight:800;color:${ink};${NUM};text-align:center">${esc(r.rank)}</span>
      ${crest(ctx, r.club, 76)}
      <div style="flex:1;display:flex;flex-direction:column;gap:4px;min-width:0"><span style="font-size:42px;font-weight:700">${esc(r.name)}</span><span style="font-size:26px;color:${T.dim}">${esc(r.meta)}</span></div>
      <span style="font-size:64px;font-weight:800;color:${i < 3 ? T.goldLight : T.text};${NUM}">${esc(r.points)}</span>
    </div>`
  })
  return feedShell({
    tag: 'أعلى نقط',
    tone: 'tip',
    label: data.label,
    body: `${heading(`أكتر ${data.rows.length} جابوا نقط`)}<div style="display:flex;flex-direction:column;gap:16px">${rows.join('')}</div>`,
  })
}

/* ── team of the week ── */

export function teamOfWeek(data, ctx) {
  return feedShell({
    tag: 'تشكيلة الجولة',
    tone: 'tip',
    label: data.label,
    body: `<div style="display:flex;justify-content:space-between;align-items:flex-end"><div style="font-size:72px;font-weight:800;line-height:1.2">أحسن 11</div><div style="display:flex;align-items:baseline;gap:10px"><span style="font-size:72px;font-weight:800;color:${T.goldLight};${NUM};line-height:1">${esc(data.total)}</span><span style="font-size:28px;color:${T.dim}">نقطة</span></div></div>
      ${pitch(ctx, data.lines)}`,
  })
}
