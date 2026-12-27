/** Second round of shapes, for the three cards the owner turned down: the line-up, a club's next matches, the captain. */

import { DISPLAY, esc, shirtCard } from '../theme.mjs'
import { clubKit, plain } from '../kits.mjs'
import { clock, crest, print } from './parts.mjs'
import { value } from './calm/block.mjs'

const white = (club) => clubKit(club).pattern === 'hoops'
const base = (club) => plain(clubKit(club))
const head = (ctx, club, text, sub, size = 124) => `<div style="display:flex;align-items:center;gap:28px;flex-shrink:0;height:170px">${crest(ctx, club, 154)}<div style="flex:1;min-width:0">${print(text, size, 'line-height:1.05')}${sub ? `<div style="font-size:33px;line-height:1.35;opacity:.88">${sub}</div>` : ''}</div></div>`

/* ── next matches ── */

const parts = (day) => { const [weekday, number, month] = String(day).split(' '); return { weekday, number, month } }
const inkOn = (club) => (white(club) ? { ground: clubKit(club).trim, ink: '#fff' } : clubKit(club))

/** Four tickets: the date is the stub, the match is the ticket. */
export function fixturesTickets(data, ctx) {
  const k = base(data.club)
  const stub = inkOn(data.club)
  const paper = white(data.club) ? '#F1F2F4' : '#FFFFFF'
  const rows = data.rows.map((f, i) => { const d = parts(f.day); const ink = '#17181C'; return `<div style="flex:${i ? 1 : 1.35};min-height:0;display:flex;border-radius:24px;overflow:hidden;background:${paper};color:${ink}"><div style="width:220px;flex-shrink:0;background:${white(data.club) ? stub.ground : k.deep};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;border-inline-end:8px dotted ${paper}">${value(d.number, i ? 100 : 140, 'line-height:.9')}<span style="font-family:${DISPLAY};font-size:${i ? 38 : 48}px;line-height:1.1">${esc(d.month)}</span></div>
    <div style="flex:1;min-width:0;display:flex;align-items:center;gap:26px;padding:0 30px">${crest(ctx, f.opponent, i ? 112 : 160)}<div style="flex:1;min-width:0">${print(f.opponentName, i ? 72 : 100)}<div style="font-size:30px">${esc(i ? f.round : `الماتش الجاي، ${f.round}`)}</div></div><div style="text-align:left"><div style="font-size:31px;font-weight:700">${esc(d.weekday)}</div>${clock(f.time, i ? 60 : 76)}</div></div></div>` })
  return shirtCard({ kit: k.ink === '#FFFFFF' || white(data.club) ? k : k, label: data.label, body: `${head(ctx, data.club, `ماتشات ${data.clubName}`, 'الأربع ماتشات الجاية في الدوري')}<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:18px;margin:22px 0 -8px">${rows.join('')}</div>` })
}
