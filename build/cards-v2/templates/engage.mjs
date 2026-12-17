/**
 * Engagement and recap cards: quiz, quiz answer, reaction poll, comparison, overall leaderboard,
 * round in numbers and join the app. Ported from the 2026-12-16 canvas boards Quiz, Poll, Compare,
 * Leaderboard, RoundNumbers and JoinApp. The quiz answer is the Quiz board with the silhouette
 * swapped for the player.
 */

import { T, esc, feedShell, logo } from '../theme.mjs'
import { avatar, crest, heading, panel } from './parts.mjs'

const NUM = 'font-variant-numeric:tabular-nums'

/* ── quiz ── */

function clueList(clues) {
  return clues
    .map(
      (c) => `<div style="display:flex;align-items:center;gap:24px;background:${T.surface};border-radius:18px;padding:0 28px;height:104px">
      <span style="width:56px;height:56px;border-radius:50%;background:${T.surface2};color:${T.cyan};font-size:30px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0">${esc(c.n)}</span>
      <span style="font-size:36px;font-weight:600">${esc(c.text)}</span>
    </div>`,
    )
    .join('')
}

const SILHOUETTE = `<div style="width:300px;height:300px;border-radius:50%;background:${T.surface};display:flex;align-items:flex-end;justify-content:center;overflow:hidden;flex-shrink:0;border:6px solid ${T.surface2}">
  <svg width="230" height="250" viewBox="0 0 230 250" aria-hidden="true"><circle cx="115" cy="80" r="62" fill="${T.deep}"></circle><path d="M10 250c0-70 47-112 105-112s105 42 105 112z" fill="${T.deep}"></path></svg>
</div>`

export function quiz(data) {
  return feedShell({
    tag: 'فزورة',
    tone: 'engage',
    body: `<div style="display:flex;align-items:center;gap:40px">${SILHOUETTE}<div style="font-size:100px;font-weight:800;line-height:1.05">مين<br>اللاعب ده؟</div></div>
      <div style="display:flex;flex-direction:column;gap:16px">${clueList(data.clues)}</div>
      <div style="font-size:30px;color:${T.dim};margin-top:auto">الإجابة النهارده الساعة ${esc(data.answerAt)}</div>`,
  })
}

export function quizAnswer(data, ctx) {
  return feedShell({
    tag: 'إجابة الفزورة',
    tone: 'done',
    body: `<div style="display:flex;align-items:center;gap:40px">${avatar(ctx, data, 300, T.up)}
        <div style="display:flex;flex-direction:column;gap:12px"><div style="font-size:84px;font-weight:800;line-height:1.1">${esc(data.name)}</div>
        <div style="display:flex;align-items:center;gap:12px;font-size:32px;color:${T.dim}">${crest(ctx, data.club, 44)}${esc(data.clubName)} · ${esc(data.pos)}</div></div></div>
      <div style="display:flex;flex-direction:column;gap:16px">${clueList(data.clues)}</div>`,
  })
}

/* ── poll ── */

const REACTIONS = {
  like: { bg: '#1F3A8A', label: 'لايك', path: 'M2 21h4V9H2v12zm20-11c0-1.1-.9-2-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.4-1.1L13.2 1 6.6 7.6C6.2 8 6 8.5 6 9v10c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7v-2z' },
  love: { bg: '#8E0E21', label: 'قلب', path: 'M12 21.4l-1.5-1.3C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.5 11.6L12 21.4z' },
}

function pollSide(ctx, side, reaction, unit) {
  const r = REACTIONS[reaction]
  return `<div style="background:${r.bg};border-radius:24px;padding:36px 28px;display:flex;flex-direction:column;align-items:center;gap:20px">
    ${crest(ctx, side.club, 200)}
    <div style="font-size:52px;font-weight:800">${esc(side.name)}</div>
    <div style="display:flex;align-items:baseline;gap:10px"><span style="font-size:100px;font-weight:800;line-height:1;${NUM}">${esc(side.value)}</span><span style="font-size:32px">${esc(unit)}</span></div>
    <div style="margin-top:auto;display:flex;align-items:center;gap:14px;background:rgba(11,20,32,0.45);border-radius:999px;padding:12px 28px">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="${T.text}" aria-hidden="true"><path d="${r.path}"></path></svg>
      <span style="font-size:32px;font-weight:700">${r.label}</span>
    </div>
  </div>`
}

export function poll(data, ctx) {
  return feedShell({
    tag: 'صوّت بالرياكت',
    tone: 'engage',
    body: `${heading(data.title, '', { size: 92 })}
      <div style="flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px">${pollSide(ctx, data.like, 'like', data.unit)}${pollSide(ctx, data.love, 'love', data.unit)}</div>
      <div style="font-size:26px;color:${T.dim};text-align:center">${esc(data.note)}</div>`,
  })
}

/* ── comparison ── */

function compareSide(ctx, p) {
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:14px">
    ${avatar(ctx, p, 220, T.surface2)}
    <div style="font-size:44px;font-weight:800">${esc(p.name)}</div>
    <div style="display:flex;align-items:center;gap:10px;font-size:26px;color:${T.dim}">${crest(ctx, p.club, 36)}${esc(p.clubName)} · ${esc(p.pos)}</div>
  </div>`
}

export function compare(data, ctx) {
  const rows = data.rows.map(
    (r, i) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) 260px minmax(0,1fr);align-items:center;height:96px;border-bottom:${i < data.rows.length - 1 ? `2px solid ${T.line}` : 'none'}">
      <span style="text-align:center;font-size:44px;font-weight:800;${NUM};color:${r.win === 'a' ? T.up : T.text}">${esc(r.a)}</span>
      <span style="text-align:center;font-size:28px;color:${T.dim}">${esc(r.label)}</span>
      <span style="text-align:center;font-size:44px;font-weight:800;${NUM};color:${r.win === 'b' ? T.up : T.text}">${esc(r.b)}</span>
    </div>`,
  )
  return feedShell({
    tag: 'مقارنة',
    tone: 'tip',
    label: data.label,
    body: `<div style="display:grid;grid-template-columns:minmax(0,1fr) 120px minmax(0,1fr);align-items:center">${compareSide(ctx, data.a)}<div style="font-size:56px;font-weight:800;color:${T.decor};text-align:center">ولا</div>${compareSide(ctx, data.b)}</div>
      ${panel(rows.join(''), 'display:flex;flex-direction:column;padding:8px 36px')}
      <div style="font-size:32px;font-weight:700;text-align:center;margin-top:auto">مين هتختار؟ قولنا في الكومنتات</div>`,
  })
}

/* ── overall leaderboard ── */

export function leaderboard(data) {
  const rows = data.rows.map((r, i) => {
    const ink = i < 3 ? T.goldLight : T.text
    const mv = r.movement > 0 ? `▲${r.movement}` : r.movement < 0 ? `▼${Math.abs(r.movement)}` : '—'
    const mc = r.movement > 0 ? T.up : r.movement < 0 ? T.down : T.dim
    return `<div style="display:flex;align-items:center;gap:24px;height:128px;background:${T.surface};border-radius:24px;padding:0 30px">
      <span style="width:56px;font-size:48px;font-weight:800;color:${ink};text-align:center;${NUM}">${esc(r.rank)}</span>
      <div style="flex:1;display:flex;flex-direction:column;gap:4px;min-width:0"><span style="font-size:38px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.team)}</span><span style="font-size:24px;color:${T.dim};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.manager)}</span></div>
      <span dir="ltr" style="width:70px;font-size:28px;font-weight:700;color:${mc};text-align:center">${mv}</span>
      <span style="width:130px;text-align:left;font-size:48px;font-weight:800;color:${ink};${NUM}">${esc(r.points)}</span>
    </div>`
  })
  return feedShell({
    tag: 'الترتيب العام',
    tone: 'tip',
    label: data.label,
    body: `${heading('مين على القمة؟', '', { size: 88 })}
      <div style="display:flex;flex-direction:column;gap:16px">${rows.join('')}</div>
      <div style="font-size:28px;color:${T.dim};margin-top:auto">الترتيب بيتقلب كل أسبوع</div>`,
  })
}

/* ── round in numbers ── */

const TILE_INK = { gold: T.goldLight, cyan: T.cyan }
const TILE_RULE = { gold: T.gold, cyan: T.cyan }

export function roundNumbers(data, ctx) {
  const tiles = data.tiles.map(
    (t) => `<div style="background:${T.surface};border-radius:24px;padding:32px;display:flex;flex-direction:column;justify-content:space-between;${t.tone ? `border-top:8px solid ${TILE_RULE[t.tone]}` : ''}">
      <span style="font-size:30px;color:${T.dim}">${esc(t.label)}</span>
      <span style="font-size:150px;font-weight:800;line-height:1;${NUM};color:${TILE_INK[t.tone] ?? T.text}">${esc(t.value)}</span>
    </div>`,
  )
  const top = data.topPlayer
  return feedShell({
    tag: 'بالأرقام',
    label: data.label,
    body: `${heading('الجولة في أرقام', '', { size: 88 })}
      <div style="flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px">${tiles.join('')}</div>
      <div style="display:flex;align-items:center;gap:20px;background:${T.surface};border-radius:24px;padding:24px 32px">
        <span style="font-size:30px;color:${T.dim}">أعلى نقط</span>
        ${crest(ctx, top.club, 48)}
        <span style="flex:1;font-size:40px;font-weight:800">${esc(top.name)}</span>
        <span style="font-size:48px;font-weight:800;color:${T.goldLight};${NUM}">${esc(top.points)}</span>
      </div>`,
  })
}

/* ── join the app ── */


const APPLE = '<path d="M17.05 12.04c-.03-3.05 2.49-4.51 2.6-4.58-1.42-2.07-3.62-2.36-4.4-2.39-1.86-.19-3.65 1.1-4.6 1.1-.96 0-2.42-1.08-4-1.05-2.04.03-3.95 1.19-5 3.02-2.13 3.69-.55 9.13 1.53 12.12 1.02 1.46 2.21 3.1 3.79 3.04 1.53-.06 2.1-.99 3.94-.99 1.84 0 2.36.99 3.97.96 1.65-.03 2.69-1.48 3.69-2.94 1.16-1.69 1.64-3.32 1.66-3.41-.04-.02-3.18-1.22-3.21-4.85zM14.04 3.4C14.86 2.4 15.42 1 15.27 0c-.86.04-1.94.58-2.79 1.59-.77.88-1.45 2.32-1.27 3.27.97.07 1.96-.49 2.83-1.46z"/>'
const ANDROID = '<path d="M17.6 9.48l1.84-3.18a.39.39 0 00-.14-.54.39.39 0 00-.54.14l-1.86 3.22A11.93 11.93 0 0012 8a11.93 11.93 0 00-4.9 1.12L5.24 5.9a.39.39 0 00-.54-.14.39.39 0 00-.14.54L6.4 9.48A11.4 11.4 0 001 18h22a11.4 11.4 0 00-5.4-8.52zM7 15.25a.95.95 0 110-1.9.95.95 0 010 1.9zm10 0a.95.95 0 110-1.9.95.95 0 010 1.9z"/>'

/** A store button the way the website draws it (FEL_WEBSITE marketing/DownloadBadge.vue). */
const storeButton = ({ icon, fill, top, main }) =>
  `<div style="display:flex;align-items:center;justify-content:center;gap:20px;height:120px;padding:0 28px;border-radius:24px;background:${T.surface};border:2px solid rgba(231,178,73,0.35)">
    <svg width="52" height="52" viewBox="0 0 24 24" aria-hidden="true" style="fill:${fill};flex-shrink:0">${icon}</svg>
    <div style="display:flex;flex-direction:column;gap:2px"><span style="font-size:22px;color:${T.dim}">${top}</span><span style="font-size:38px;font-weight:800;line-height:1.1">${main}</span></div>
  </div>`

export function joinApp(data, ctx) {
  // The real app, big enough to read on a phone feed: the squad screen from the Play listing,
  // zoomed onto the pitch. Its header (a dated deadline) stays outside the frame, so the card never
  // carries a stale time. The phone rises from behind the store buttons.
  const phone = `<div style="position:relative;flex:1;min-height:0;display:flex;justify-content:center;overflow:hidden">
    <div style="position:absolute;top:0;width:560px;height:calc(100% + 60px);border-radius:64px 64px 0 0;border:16px solid #22324A;border-bottom:0;background:#0B1420;overflow:hidden;box-shadow:0 0 160px rgba(231,178,73,0.22)">
      <img src="${ctx.appShot('squad.jpg')}" alt="" style="display:block;width:118%;margin-inline-start:-9%;margin-top:-50%">
    </div>
    <div style="position:absolute;left:0;right:0;bottom:0;height:140px;background:linear-gradient(to bottom,rgba(11,20,32,0),${T.bg})"></div>
  </div>`
  return feedShell({
    tag: 'العب معانا',
    tone: 'tip',
    body: `<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:28px">
      <div style="text-align:center;display:flex;flex-direction:column;gap:12px">
        <div style="font-size:80px;font-weight:800;line-height:1.3">اعمل فريقك في الدوري المصري</div>
        <div style="font-size:32px;color:${T.dim}">اختار 15 لاعب · نقطك من الماتشات الحقيقية</div>
      </div>
      ${phone}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
        ${storeButton({ icon: ANDROID, fill: '#A4C639', top: 'نزّلها من', main: 'جوجل بلاي' })}
        ${storeButton({ icon: APPLE, fill: T.text, top: 'حمّلها من', main: 'آب ستور' })}
      </div>
    </div>`,
  })
}

/* ── predict the score ── */

const qBox = `<span style="width:150px;height:180px;border-radius:24px;background:linear-gradient(150deg,${T.goldLight},${T.gold});color:${T.goldInk};font-size:110px;font-weight:800;display:flex;align-items:center;justify-content:center">؟</span>`

export function predict(data, ctx) {
  const side = (s) => `<div style="display:flex;flex-direction:column;align-items:center;gap:20px;width:250px">${crest(ctx, s.club, 220)}<span style="font-size:44px;font-weight:800">${esc(s.name)}</span></div>`
  return feedShell({
    tag: 'توقع النتيجة',
    tone: 'engage',
    label: data.label,
    body: `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:56px">
      <div style="font-size:120px;font-weight:800;line-height:1.2">توقع النتيجة</div>
      <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
        ${side(data.home)}
        <div dir="ltr" style="display:flex;align-items:center;gap:20px">${qBox}<span style="font-size:60px;color:${T.decor};font-weight:800">–</span>${qBox}</div>
        ${side(data.away)}
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:12px">
        <div style="font-size:40px;font-weight:700">${esc(data.when)}</div>
        <div style="font-size:30px;color:${T.dim}">اكتب توقعك في الكومنت</div>
      </div>
    </div>`,
  })
}

/* ── golden match vote ── */

export function goldenMatch(data, ctx) {
  const rows = data.rows.map(
    (r) => `<div style="display:flex;align-items:center;gap:28px;background:${T.surface};border-radius:24px;padding:24px 32px;height:150px;box-sizing:border-box">
      <span style="width:96px;height:96px;border-radius:18px;background:linear-gradient(150deg,${T.goldLight},${T.gold});color:${T.goldInk};font-size:56px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0">${esc(r.n)}</span>
      <div style="flex:1;display:flex;align-items:center;gap:16px;min-width:0">
        ${crest(ctx, r.home, 64)}<span style="font-size:38px;font-weight:700">${esc(r.homeName)}</span>
        <span style="font-size:28px;color:${T.decor}">×</span>
        <span style="font-size:38px;font-weight:700">${esc(r.awayName)}</span>${crest(ctx, r.away, 64)}
      </div>
      <span style="font-size:26px;color:${T.dim};white-space:nowrap">${esc(r.when)}</span>
    </div>`,
  )
  return feedShell({
    tag: 'تصويت',
    tone: 'engage',
    label: data.label,
    body: `<div style="display:flex;flex-direction:column;gap:24px">
        <div style="font-size:100px;font-weight:800;line-height:1.3">ماتش الجولة<br><span style="color:${T.goldLight}">الذهبي</span></div>
        <div style="font-size:32px;color:${T.dim}">مين أقوى ماتش في الجولة؟ اكتب رقمه في الكومنت</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:20px">${rows.join('')}</div>`,
  })
}
