/**
 * The "before the deadline" cards: price moves, injuries, differentials, most selected, best picks,
 * fixture difficulty and the season leaders. Ported from the 2026-12-16 canvas boards of the same
 * names (PriceChange, Injuries, Differentials, MostSelected, BestPicks, Difficulty, AssistKings).
 */

import { T, esc, feedShell, rowHeight } from '../theme.mjs'
import { avatar, crest, heading, panel } from './parts.mjs'

const NUM = 'font-variant-numeric:tabular-nums'

/* ── price moves ── */

function priceSide(ctx, p, { up }) {
  const ink = up ? T.up : T.down
  const arrow = up ? 'M12 19V5M5 12l7-7 7 7' : 'M12 5v14M19 12l-7 7-7-7'
  return `<div style="flex:1;border-radius:24px;background:${T.surface};padding:40px;display:flex;flex-direction:column;gap:24px;border-top:8px solid ${ink}">
    <div style="display:flex;align-items:center;gap:14px;font-size:34px;font-weight:700;color:${ink}"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${arrow}"></path></svg>${up ? 'سعره طلع' : 'سعره نزل'}</div>
    <div style="display:flex;align-items:center;gap:28px">
      ${avatar(ctx, p, 120)}
      <div style="flex:1;display:flex;flex-direction:column;gap:8px"><div style="font-size:60px;font-weight:800">${esc(p.name)}</div><div style="font-size:28px;color:${T.dim}">${esc(p.clubName)} · ${esc(p.pos)}</div></div>
    </div>
    <div style="display:flex;align-items:baseline;gap:20px;margin-top:auto">
      <span style="font-size:120px;font-weight:800;line-height:1;${NUM}">${esc(p.price)}</span>
      <span dir="ltr" style="font-size:44px;font-weight:800;color:${ink};${NUM}">${esc(p.change)}</span>
    </div>
  </div>`
}

export function priceDay(data, ctx) {
  const sides = [data.riser && priceSide(ctx, data.riser, { up: true }), data.faller && priceSide(ctx, data.faller, { up: false })]
  return feedShell({
    tag: 'تغيير الأسعار',
    tone: 'tip',
    label: data.label,
    body: `<div style="flex:1;display:flex;flex-direction:column;gap:28px">${sides.filter(Boolean).join('')}</div>`,
  })
}

/* ── injuries ── */

const STATUS = {
  INJURED: { label: 'مصاب', ink: T.orange, bg: 'rgba(240,138,60,0.16)' },
  SUSPENDED: { label: 'موقوف', ink: T.down, bg: 'rgba(226,106,106,0.16)' },
  DOUBTFUL: { label: 'مشكوك فيه', ink: T.amber, bg: 'rgba(242,193,78,0.16)' },
}

export function injuries(data, ctx) {
  const n = data.rows.length
  const img = n > 2 ? 90 : 110
  const rows = data.rows.map((p) => {
    const s = STATUS[p.status]
    return `<div style="display:flex;align-items:center;gap:28px;background:${T.surface};border-radius:24px;padding:${n > 2 ? 24 : 32}px 36px">
      ${avatar(ctx, p, img)}
      <div style="flex:1;display:flex;flex-direction:column;gap:8px">
        <div style="font-size:${n > 2 ? 42 : 48}px;font-weight:800">${esc(p.name)}</div>
        <div style="font-size:28px;color:${T.dim}">${esc(p.clubName)} · ${esc(p.pos)} · ${esc(p.price)}</div>
      </div>
      <span style="padding:12px 24px;border-radius:999px;background:${s.bg};color:${s.ink};font-size:30px;font-weight:700">${s.label}</span>
    </div>`
  })
  const legend = Object.values(STATUS)
    .map((s) => `<span style="display:flex;align-items:center;gap:10px"><span style="width:16px;height:16px;border-radius:50%;background:${s.ink}"></span>${s.label}</span>`)
    .join('')
  return feedShell({
    tag: 'غيابات',
    tone: 'tip',
    label: data.label,
    body: `${heading('راجع فريقك\nقبل الديدلاين', `اللاعيبة دول مش جاهزين ${data.forRound}`)}
      <div style="display:flex;flex-direction:column;gap:20px">${rows.join('')}</div>
      <div style="margin-top:auto;display:flex;gap:24px;font-size:26px;color:${T.dim}">${legend}</div>`,
  })
}

/* ── differentials ── */

export function differentials(data, ctx) {
  const tiles = data.rows.map(
    (p) => `<div style="background:${T.surface};border-radius:24px;padding:32px 24px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center">
      ${avatar(ctx, p, 150)}
      <div style="font-size:38px;font-weight:800">${esc(p.name)}</div>
      <div style="display:flex;align-items:center;gap:10px;font-size:24px;color:${T.dim}">${crest(ctx, p.club, 34)}${esc(p.clubName)} · ${esc(p.pos)} · ${esc(p.price)}</div>
      <div dir="ltr" style="margin-top:auto;font-size:80px;font-weight:800;color:${T.goldLight};${NUM};line-height:1">${esc(p.sel)}</div>
      <div style="font-size:24px;color:${T.dim}">متوسط نقطه ${esc(p.form)}</div>
    </div>`,
  )
  return feedShell({
    tag: 'ديفرنشال',
    tone: 'tip',
    label: data.label,
    body: `${heading('محدش واخد\nباله منهم', `متوسط نقط عالي وأقل من ${data.ceiling} من المدربين معاهم`)}
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;flex:1">${tiles.join('')}</div>`,
  })
}

/* ── most selected ── */

export function mostSelected(data, ctx) {
  const rows = data.rows.map((p, i) => {
    const lead = i === 0
    return `<div style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <div style="display:flex;align-items:center;gap:14px">${crest(ctx, p.club, 44)}<span style="font-size:38px;font-weight:700">${esc(p.name)}</span><span style="font-size:24px;color:${T.dim}">${esc(p.pos)} · ${esc(p.clubName)}</span></div>
        <span dir="ltr" style="font-size:44px;font-weight:800;${NUM};color:${lead ? T.goldLight : T.text}">${esc(p.sel)}%</span>
      </div>
      <div style="height:22px;border-radius:999px;background:${T.surface};overflow:hidden;display:flex">
        <div style="height:22px;border-radius:999px;width:${Math.max(2, Math.min(100, Number(p.share)))}%;background:${lead ? `linear-gradient(150deg,${T.goldLight},${T.gold})` : T.deep}"></div>
      </div>
    </div>`
  })
  return feedShell({
    tag: 'الأكثر اختيارًا',
    tone: 'tip',
    label: data.label,
    body: `${heading('الكل معاهم', 'نسبة المدربين اللي اختاروا كل لاعب')}
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:30px">${rows.join('')}</div>`,
  })
}

/* ── best picks ── */

export function bestPicks(data, ctx) {
  const tiles = data.picks.map(
    (p) => `<div style="background:${T.surface};border-radius:24px;padding:28px;display:flex;flex-direction:column;gap:14px">
      <span style="align-self:flex-start;padding:6px 18px;border-radius:999px;background:${T.surface2};font-size:24px;font-weight:700;color:${T.dim}">${esc(p.pos)}</span>
      ${avatar(ctx, p, 110)}
      <span style="font-size:42px;font-weight:800">${esc(p.name)}</span>
      <span style="font-size:26px;color:${T.dim}">${esc(p.clubName)} · ${esc(p.price)}</span>
      <div style="margin-top:auto;display:flex;align-items:baseline;gap:10px"><span style="font-size:64px;font-weight:800;color:${T.goldLight};${NUM};line-height:1">${esc(p.form)}</span><span style="font-size:24px;color:${T.dim}">متوسط نقطه</span></div>
    </div>`,
  )
  return feedShell({
    tag: 'أحسن اختيارات',
    tone: 'tip',
    label: data.label,
    body: `${heading('الأقوى في كل مركز', `على حسب متوسط النقط قبل ${data.gameweek}`, { size: 88 })}
      <div style="flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px">${tiles.join('')}</div>`,
  })
}

/* ── fixture difficulty ── */

const SCALE = { 1: [T.up, T.bg], 2: [T.lime, T.bg], 3: [T.orange, T.bg], 4: [T.down, T.bg], 5: [T.live, '#FFFFFF'] }

export function difficulty(data, ctx) {
  const h = rowHeight(data.rows.length, { available: 760, gap: 10, max: 96 })
  const chip = (d) => `<span style="height:44px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;background:${SCALE[d][0]};color:${SCALE[d][1]}">${esc(d)}</span>`
  const rows = data.rows.map(
    (r) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) 64px 40px 64px minmax(0,1fr);align-items:center;gap:12px;height:${h}px;background:${T.surface};border-radius:14px;padding:0 20px">
      <div style="display:flex;align-items:center;gap:12px">${crest(ctx, r.home, 44)}<span style="font-size:30px;font-weight:700">${esc(r.homeName)}</span></div>
      ${chip(r.homeDifficulty)}
      <span style="text-align:center;font-size:22px;color:${T.dim}">×</span>
      ${chip(r.awayDifficulty)}
      <div style="display:flex;align-items:center;gap:12px;justify-content:flex-end"><span style="font-size:30px;font-weight:700">${esc(r.awayName)}</span>${crest(ctx, r.away, 44)}</div>
    </div>`,
  )
  const legend = [1, 2, 3, 4, 5].map((d) => `<span style="width:40px;height:18px;border-radius:6px;background:${SCALE[d][0]}"></span>`).join('')
  return feedShell({
    tag: 'صعوبة الماتشات',
    tone: 'tip',
    label: data.label,
    body: `${heading('مين ماتشه سهل؟', '', { size: 72 })}
      <div style="display:flex;flex-direction:column;gap:10px">${rows.join('')}</div>
      <div style="display:flex;gap:20px;align-items:center;font-size:24px;color:${T.dim};margin-top:auto"><span>سهل</span>${legend}<span>صعب</span></div>`,
  })
}

/* ── season leaders ── */

const TONES = {
  cyan: { ink: T.cyan, tag: 'engage' },
  gold: { ink: T.goldLight, tag: 'tip' },
  green: { ink: T.up, tag: 'done' },
}

export function leaders(data, ctx) {
  const tone = TONES[data.tone] ?? TONES.gold
  const photos = data.photos.map(
    (p) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:12px">${avatar(ctx, p, 170, tone.ink)}<span style="font-size:30px;font-weight:700">${esc(p.name)}</span></div>`,
  )
  const rows = data.rows.map(
    (r, i) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) 120px 150px;align-items:center;height:74px;border-bottom:${i < data.rows.length - 1 ? `2px solid ${T.line}` : 'none'}">
      <div style="display:flex;align-items:center;gap:14px">${crest(ctx, r.club, 44)}<span style="font-size:32px;font-weight:700">${esc(r.name)}</span><span style="font-size:22px;color:${T.dim}">${esc(r.pos)}</span></div>
      <span style="text-align:center;font-size:40px;font-weight:800;color:${tone.ink};${NUM}">${esc(r.value)}</span>
      <span style="text-align:center;font-size:28px;color:${T.dim};${NUM}">${esc(r.points)} نقطة</span>
    </div>`,
  )
  return feedShell({
    tag: data.tag,
    tone: tone.tag,
    label: data.label,
    body: `${heading(data.title, `الأكتر ${data.unit} في الدوري الموسم ده`)}
      <div style="display:flex;gap:20px">${photos.join('')}</div>
      ${panel(rows.join(''), 'display:flex;flex-direction:column;padding:6px 32px')}`,
  })
}
