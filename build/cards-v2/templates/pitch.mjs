/**
 * The green pitch the winner, team-of-the-week and line-up cards share (canvas boards Winner,
 * TeamOfWeek, Lineup). A card may draw its men its own way through `drawPlayer`.
 * Lines come forwards first, keeper last; each player is his club's shirt, a name tag and a points pill
 * (shirts instead of badges: owner, 2026-12-23).
 * A captain wears a C badge and a gold pill; the eleven's top scorer gets the gold pill alone.
 */

import { T, esc } from '../theme.mjs'
import { shirt } from './parts.mjs'

const NUM = 'font-variant-numeric:tabular-nums'

function player(ctx, p) {
  const gold = p.captain || p.top
  const badge = p.captain
    ? `<span style="position:absolute;top:-6px;left:42px;width:34px;height:34px;border-radius:50%;background:${T.gold};color:${T.goldInk};font-size:20px;font-weight:800;display:flex;align-items:center;justify-content:center">C</span>`
    : ''
  return `<div style="position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;width:186px">
    ${shirt(ctx, p.club, 88)}${badge}
    <span style="font-size:21px;font-weight:700;background:rgba(11,20,32,0.8);padding:3px 10px;border-radius:8px;white-space:nowrap">${esc(p.name)}</span>
    <span style="font-size:24px;font-weight:800;background:${gold ? T.gold : T.text};color:${gold ? T.goldInk : T.bg};padding:1px 14px;border-radius:8px;${NUM}">${esc(p.points)}</span>
  </div>`
}

export function pitch(ctx, lines, drawPlayer = player) {
  const rows = lines
    .map((line) => `<div style="position:relative;display:flex;justify-content:space-evenly">${line.map((p) => drawPlayer(ctx, p, line.length)).join('')}</div>`)
    .join('')
  return `<div style="position:relative;flex:1;min-height:0;border-radius:24px;background:linear-gradient(180deg,#0F4D3A,#0B3F2F);overflow:hidden;display:flex;flex-direction:column;justify-content:space-around;padding:18px 6px">
    <div aria-hidden="true" style="position:absolute;left:50%;top:-110px;width:300px;height:220px;margin-left:-150px;border:3px solid rgba(243,241,231,0.18);border-radius:50%"></div>
    <div aria-hidden="true" style="position:absolute;left:50%;bottom:0;width:420px;height:140px;margin-left:-210px;border:3px solid rgba(243,241,231,0.18);border-bottom:none"></div>
    ${rows}
  </div>`
}
