/**
 * Matchday and results: a day heading, then one row per match. Approved designs: "Results ·
 * Matchday" and "Results · Results" on the 2026-12-16 canvas.
 */

import { T, esc, feedShell, rowHeight } from '../theme.mjs'

/**
 * What the body has below the heading block: 1350 − 120 padding − 72 top bar − 90 footer − 64 gaps
 * = 1004, less the 200px heading and its 32px gap. Long days close the gaps up rather than spill.
 */
const LIST_SPACE = 772
const listGap = (n) => (n > 6 ? 10 : 18)

function heading(day, sub) {
  return `<div style="display:flex;flex-direction:column;gap:12px">
    <div style="font-size:104px;font-weight:800;line-height:1.35">${esc(day)}</div>
    <div style="font-size:36px;color:${T.dim}">${esc(sub)}</div>
  </div>`
}

/** Shared row: home on the right, the middle cell, away on the left. Scales down for long lists. */
function row({ f, middle, ctx, h, homeInk = T.text, awayInk = T.text }) {
  const crest = Math.round(Math.min(80, h * 0.55))
  const name = Math.round(Math.min(40, h * 0.29))
  const team = (code, label, ink, end) => {
    const img = `<img src="${esc(ctx.crest(code))}" alt="" style="width:${crest}px;height:${crest}px;object-fit:contain">`
    const txt = `<span style="font-size:${name}px;font-weight:700;color:${ink}">${esc(label)}</span>`
    return `<div style="display:flex;align-items:center;gap:18px;${end ? 'justify-content:flex-end' : ''}">${end ? txt + img : img + txt}</div>`
  }
  return `<div data-row="fixture" style="display:grid;grid-template-columns:minmax(0,1fr) 190px minmax(0,1fr);align-items:center;height:${h}px;background:${T.surface};border-radius:24px;padding:0 32px">
    ${team(f.home, f.homeName, homeInk, false)}
    ${middle}
    ${team(f.away, f.awayName, awayInk, true)}
  </div>`
}

/** The list takes the space under the heading and sits in its middle, so short days don't leave a hole. */
function list(rows) {
  return `<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:${listGap(rows.length)}px">${rows.join('')}</div>`
}

export function matchday(data, ctx) {
  const h = rowHeight(data.fixtures.length, { available: LIST_SPACE, gap: listGap(data.fixtures.length) })
  const time = Math.round(Math.min(48, h * 0.34))
  const rows = data.fixtures.map((f) =>
    row({
      f,
      ctx,
      h,
      middle: `<div style="display:flex;flex-direction:column;align-items:center;gap:2px"><span dir="ltr" style="font-size:${time}px;font-weight:800;font-variant-numeric:tabular-nums">${esc(f.time)}</span><span style="font-size:${Math.round(time / 2)}px;color:${T.dim}">${esc(f.period)}</span></div>`,
    }),
  )
  const count = data.fixtures.length === 1 ? 'ماتش واحد' : data.fixtures.length === 2 ? 'ماتشين' : `${data.fixtures.length} ماتشات`
  return feedShell({
    tag: 'ماتشات النهارده',
    label: data.gameweek,
    body: heading(data.day, `${data.date} · ${count}`) + list(rows),
  })
}

export function results(data, ctx) {
  const h = rowHeight(data.fixtures.length, { available: LIST_SPACE, gap: listGap(data.fixtures.length) })
  const score = Math.round(Math.min(64, h * 0.43))
  const rows = data.fixtures.map((f) =>
    row({
      f,
      ctx,
      h,
      homeInk: f.homeScore >= f.awayScore ? T.text : T.dim,
      awayInk: f.awayScore >= f.homeScore ? T.text : T.dim,
      middle: `<div dir="ltr" style="text-align:center;font-size:${score}px;font-weight:800;font-variant-numeric:tabular-nums">${esc(f.awayScore)}<span style="color:${T.decor};padding:0 14px">–</span>${esc(f.homeScore)}</div>`,
    }),
  )
  const n = data.fixtures.length
  const done = n === 1 ? 'الماتش خلص' : n === 2 ? 'الماتشين خلصوا' : `${n} ماتشات خلصت`
  return feedShell({
    tag: 'النتايج',
    tone: 'done',
    label: data.gameweek,
    body: heading(data.day, `${data.date} · ${done}`) + list(rows),
  })
}
