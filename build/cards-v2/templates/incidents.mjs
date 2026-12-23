/**
 * A red card, a missed penalty, half time and a line-up. Approved designs RedCard, PenMiss, HalfTime
 * and Lineup on the 2026-12-16 canvas.
 */

import { FEED, T, esc, feedShell } from '../theme.mjs'
import { avatar, crest, panel } from './parts.mjs'
import { pitch } from './pitch.mjs'
import { score } from './live.mjs'

const NUM = 'font-variant-numeric:tabular-nums'

/** The points lost, in the red every deduction uses. */
const lost = (points, word) => `<div style="display:flex;align-items:baseline;gap:10px;padding:14px 32px;border-radius:20px;background:rgba(226,106,106,0.14);color:${T.down};flex-shrink:0">
    <span dir="ltr" style="font-size:88px;font-weight:800;line-height:1;${NUM}">${esc(points)}</span><span style="font-size:32px;font-weight:700">${esc(word)}</span>
  </div>`

const twoLines = (title, sub) => `<div style="display:flex;flex-direction:column;gap:8px">
    <div style="font-size:34px;font-weight:700">${esc(title)}</div>
    <div style="font-size:26px;color:${T.dim}">${esc(sub)}</div>
  </div>`

const eyebrow = (data, color) =>
  `<div style="font-size:30px;font-weight:600;color:${color}">${[data.match, `د ${data.minute}`, data.note].filter(Boolean).map(esc).join(' · ')}</div>`

const nameBlock = ({ name, meta }) => `<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:14px">
    <div style="font-size:64px;font-weight:800;line-height:1.2">${esc(name)}</div>
    <div style="font-size:32px;color:${T.dim}">${esc(meta)}</div>
  </div>`

const live = (data, body) => feedShell({ tag: 'مباشر', tone: 'live', dot: true, label: data.gameweek, body })

export function redCard(data, ctx) {
  return live(data, `<div aria-hidden="true" style="position:absolute;width:520px;height:720px;border-radius:40px;background:rgba(201,17,43,0.10);left:-120px;top:420px;transform:rotate(-14deg)"></div>
    <div style="position:relative;flex:1;display:flex;flex-direction:column;justify-content:space-evenly;gap:44px">
      <div style="display:flex;align-items:center;gap:48px">
        <div style="width:170px;height:238px;border-radius:20px;background:${T.live};transform:rotate(-8deg);flex-shrink:0"></div>
        <div style="display:flex;flex-direction:column;gap:14px">${eyebrow(data, T.liveText)}<div style="font-size:168px;font-weight:800;line-height:1.15">طرد</div></div>
      </div>
      ${panel(`${avatar(ctx, data.player, 230, T.live)}${nameBlock(data.player)}`, 'display:flex;align-items:center;gap:40px;padding:40px')}
      <div style="display:flex;align-items:center;gap:32px">${lost(data.points, 'نقاط')}${twoLines('ومش هيلعب الماتش الجاي', 'لو معاك، غيّره قبل الديدلاين')}</div>
    </div>`)
}

export function penaltyMiss(data, ctx) {
  return live(data, `<div aria-hidden="true" style="position:absolute;width:1400px;height:1400px;border-radius:50%;border:2px solid rgba(226,106,106,0.16);left:-160px;top:520px"></div>
    <div style="position:relative;flex:1;display:flex;flex-direction:column;justify-content:space-evenly;gap:44px">
      <div style="display:flex;flex-direction:column;gap:14px">${eyebrow(data, T.down)}<div style="font-size:128px;font-weight:800;line-height:1.2">ضربة جزاء<br>ضايعة</div></div>
      <div style="display:flex;align-items:center;gap:40px"><div style="filter:grayscale(0.6);flex-shrink:0">${avatar(ctx, data.player, 270, T.decor)}</div>${nameBlock(data.player)}</div>
      ${panel(`${lost(data.points, 'نقطة')}${twoLines('خصم ضربة الجزاء الضايعة', data.owners)}`, 'display:flex;align-items:center;gap:32px;padding:32px 36px')}
    </div>`)
}

export function halfTime(data, ctx) {
  const team = (code, name) => `<div style="width:290px;display:flex;flex-direction:column;align-items:center;gap:22px">
    ${crest(ctx, code, 210)}<span style="font-size:44px;font-weight:800;text-align:center;line-height:1.25">${esc(name)}</span></div>`
  const middle = FEED.w / 2
  return feedShell({
    tag: 'بين الشوطين',
    tone: 'pause',
    label: data.gameweek,
    body: `<div aria-hidden="true" style="position:absolute;left:${middle - 1}px;top:160px;width:2px;height:1036px;background:${T.line}"></div>
    <div aria-hidden="true" style="position:absolute;width:520px;height:520px;border-radius:50%;border:2px solid ${T.line};left:${middle - 260}px;top:415px"></div>
    <div style="position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:72px">
      <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
        ${team(data.home, data.homeName)}
        <div style="background:${T.bg};padding:18px 8px">${score({ home: data.homeScore, away: data.awayScore, homeInk: T.text, awayInk: T.text, size: 160 })}</div>
        ${team(data.away, data.awayName)}
      </div>
      ${panel(
        `<div style="font-size:46px;font-weight:800">مين أحسن لاعب في الشوط الأول؟</div><div style="font-size:30px;color:${T.dim}">اكتب اسمه في الكومنت</div>`,
        'padding:36px 48px;text-align:center;display:flex;flex-direction:column;gap:12px',
      )}
    </div>`,
  })
}

/* ── line-up ── */

const PITCH_WIDTH = 920

const starter = (color) => (ctx, p, inLine) => `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:${Math.floor(PITCH_WIDTH / Math.max(inLine, 3))}px">
    <div style="width:68px;height:68px;border-radius:50%;box-sizing:border-box;background:${p.isKeeper ? T.amber : esc(color)};border:4px solid ${T.text};box-shadow:0 0 0 2px rgba(11,20,32,0.5)"></div>
    <span data-name style="font-size:25px;font-weight:700;background:rgba(11,20,32,0.78);padding:4px 12px;border-radius:8px;white-space:nowrap">${esc(p.name)}</span>
  </div>`

export function lineup(data, ctx) {
  return feedShell({
    tag: 'التشكيل الرسمي',
    label: data.match,
    body: `<div style="display:flex;align-items:center;gap:24px">
      ${crest(ctx, data.club, 96)}
      <div style="flex:1;display:flex;flex-direction:column;gap:6px">
        <span style="font-size:56px;font-weight:800;line-height:1.2">${esc(`تشكيل ${data.clubName}`)}</span>
        <span style="font-size:26px;color:${T.dim}">الماتش <span dir="ltr" style="${NUM}">${esc(data.time)}</span> · نقاط المشاركة بتبدأ من هنا</span>
      </div>
      <span dir="ltr" style="font-size:44px;font-weight:800;color:${T.goldLight};${NUM}">${esc(data.formation)}</span>
    </div>
    ${pitch(ctx, data.lines, starter(data.color))}`,
  })
}
