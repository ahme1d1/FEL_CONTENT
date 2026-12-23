/**
 * A match in progress: the goal card and the full-time card. Approved designs "Live goal card" and
 * "Full time card" on the 2026-12-16 canvas, without the fantasy totals, which do not exist yet when
 * these go out.
 */

import { T, esc, feedShell } from '../theme.mjs'
import { avatar, crest, panel } from './parts.mjs'

const NUM = 'font-variant-numeric:tabular-nums'
const GOLD = `linear-gradient(150deg,${T.goldLight},${T.gold})`

/** The score, laid out left to right inside the RTL card so the home number sits by the home crest. */
export function score({ home, away, homeInk, awayInk, size }) {
  return `<div dir="ltr" style="display:flex;align-items:center;gap:${Math.round(size * 0.16)}px;font-size:${size}px;font-weight:800;line-height:1;${NUM}"><span style="color:${awayInk}">${esc(away)}</span><span style="font-size:${Math.round(size * 0.53)}px;color:${T.decor}">–</span><span style="color:${homeInk}">${esc(home)}</span></div>`
}

/* ── goal ── */

function pointsChip(points) {
  if (!points) return ''
  const look = points.startsWith('-') ? `background:rgba(226,106,106,0.16);color:${T.down}` : `background:${GOLD};color:${T.goldInk}`
  return `<div style="align-self:flex-start;display:flex;align-items:baseline;gap:10px;padding:12px 32px;border-radius:18px;${look}">
    <span dir="ltr" style="font-size:76px;font-weight:800;line-height:1;${NUM}">${esc(points)}</span><span style="font-size:30px;font-weight:700">نقاط</span>
  </div>`
}

/** Small on purpose: on this card the goal dominates and the assist sits under it (owner, 2026-12-16). */
function assistRow(assist, ctx) {
  if (!assist) return ''
  return `<div style="align-self:flex-start;display:flex;align-items:center;gap:20px;background:${T.surface};border:2px solid rgba(74,188,217,0.35);border-radius:20px;padding:14px 30px 14px 18px;direction:rtl">
    ${avatar(ctx, assist, 84, T.cyan)}
    <span style="font-size:30px;font-weight:700;color:${T.cyan}">أسيست</span>
    <span style="font-size:38px;font-weight:700">${esc(assist.name)}</span>
    ${assist.points ? `<span dir="ltr" style="font-size:40px;font-weight:800;color:${T.cyan};${NUM}">${esc(assist.points)}</span>` : ''}
  </div>`
}

export function goal(data, ctx) {
  const own = data.kind === 'own'
  const accent = own ? T.down : T.gold
  const ink = (side) => (side === data.side ? T.goldLight : T.dim)
  return feedShell({
    tag: `مباشر · د ${data.minute}`,
    tone: 'live',
    dot: true,
    glow: 'rgba(201,17,43,0.08)',
    label: data.gameweek,
    body: `<div style="flex:1;display:flex;flex-direction:column;justify-content:space-evenly;gap:32px">
      <div style="font-size:${own ? 116 : 150}px;font-weight:800;line-height:1.2;text-align:center">${own ? 'هدف عكسي' : 'جوووول'}</div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:26px">
        <div style="display:flex;align-items:center;justify-content:center;gap:48px">
          ${crest(ctx, data.home, 170)}
          ${score({ home: data.homeScore, away: data.awayScore, homeInk: ink('home'), awayInk: ink('away'), size: 170 })}
          ${crest(ctx, data.away, 170)}
        </div>
        <div style="font-size:38px;font-weight:700;color:${T.goldLight}">${esc(data.line)}</div>
      </div>
      ${panel(
        `${avatar(ctx, data.scorer, 270, accent)}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:16px">
          <div style="font-size:66px;font-weight:800;line-height:1.2">${esc(data.scorer.name)}</div>
          <div style="font-size:30px;color:${T.dim}">${esc(data.scorer.meta)}</div>
          ${pointsChip(data.points)}
        </div>`,
        `display:flex;align-items:center;gap:40px;padding:36px;border-top:8px solid ${accent}`,
      )}
      ${assistRow(data.assist, ctx)}
    </div>`,
  })
}

/* ── full time ── */

const BALL = `<svg width="30" height="30" viewBox="0 0 26 26" aria-hidden="true" style="flex-shrink:0"><circle cx="13" cy="13" r="11" fill="${T.text}"></circle><path d="M13 7l5 3.6-1.9 5.9H9.9L8 10.6z" fill="${T.bg}"></path></svg>`

/** Seven a side is the most a column has had to hold; the type steps down before it would spill. */
const rowSize = (n) => (n > 6 ? 28 : n > 4 ? 32 : 36)

function scorers(goals, size) {
  const rows = goals.map(
    (g) => `<div data-row="scorer" style="display:flex;flex-direction:column;gap:4px"><div style="display:flex;align-items:center;gap:14px">${BALL}
      <span style="flex:1;min-width:0;font-size:${size}px;font-weight:700">${esc(g.name)}${g.note ? ` <span style="font-size:${size - 10}px;font-weight:600;color:${T.dim}">(${esc(g.note)})</span>` : ''}</span>
      <span dir="ltr" style="font-size:${size - 6}px;font-weight:600;color:${T.dim};${NUM}">${esc(g.minute)}</span></div>
      ${g.assist ? `<div style="padding-right:44px;font-size:${size - 10}px;color:${T.cyan}">أسيست · ${esc(g.assist)}</div>` : ''}
    </div>`,
  )
  return panel(rows.join(''), 'padding:30px 32px;display:flex;flex-direction:column;gap:22px')
}

export function fullTime(data, ctx) {
  const { homeScore, awayScore, homeGoals, awayGoals } = data
  const team = (code, name, ink) => `<div style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:24px">
    ${crest(ctx, code, 220)}
    <span style="font-size:46px;font-weight:800;text-align:center;line-height:1.25;color:${ink}">${esc(name)}</span>
  </div>`
  const homeInk = homeScore >= awayScore ? T.text : T.dim
  const awayInk = awayScore >= homeScore ? T.text : T.dim
  const size = rowSize(Math.max(homeGoals.length, awayGoals.length))
  const goalless = homeScore + awayScore === 0
  const listed = homeGoals.length + awayGoals.length > 0
  const below = goalless
    ? `<div style="text-align:center;font-size:40px;font-weight:600;color:${T.dim}">ماتش من غير أهداف</div>`
    : listed
      ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px">${homeGoals.length ? scorers(homeGoals, size) : '<div></div>'}${awayGoals.length ? scorers(awayGoals, size) : '<div></div>'}</div>`
      : ''
  return feedShell({
    tag: 'نهاية المباراة',
    tone: 'done',
    label: data.gameweek,
    body: `<div style="flex:1;display:flex;flex-direction:column;justify-content:space-evenly;gap:32px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
        ${team(data.home, data.homeName, homeInk)}
        ${score({ home: homeScore, away: awayScore, homeInk, awayInk, size: 190 })}
        ${team(data.away, data.awayName, awayInk)}
      </div>
      ${below}
    </div>`,
  })
}
