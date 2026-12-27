/** A club's last five matches and its scorers, in that club's own colours and nothing else. Three shapes each. */

import { DISPLAY, SIDE, esc, shirtCard } from '../theme.mjs'
import { clubKit, plain } from '../kits.mjs'
import { counted, crest, player, print } from './parts.mjs'
import { ruleOn, value } from './calm/block.mjs'

const head = (ctx, data, text, sub, size = 128) => `<div style="display:flex;align-items:center;gap:28px;flex-shrink:0;height:176px">${crest(ctx, data.club, 160)}<div style="flex:1;min-width:0">${print(text, size, 'line-height:1.05')}<div style="font-size:34px;line-height:1.35;opacity:.88">${esc(sub)}</div></div></div>`
/** The club's shirt with its own cut: stripes, sleeves, shoulders. Only lines across the bottom are left off. */
const flat = (club) => plain(clubKit(club))
/**
 * How a club fills things in. Zamalek's shirt is white, so what is a red ground on an Ahly card is, on his, the red of
 * the two lines across the chest: the wins, the leader, the block.
 */
const isWhite = (club) => clubKit(club).pattern === 'hoops'
const solid = (club) => { const k = clubKit(club); return isWhite(club) ? { ground: k.trim, ink: '#FFFFFF', deep: k.ink, pop: '#FFFFFF', pattern: 'plain' } : flat(club) }
/** The two lines across the chest, edge to edge. */
const chest = (color, thick, gap, style = '') => `<div aria-hidden="true" style="height:${thick * 2 + gap}px;flex-shrink:0;margin:0 -${SIDE}px;background:linear-gradient(${color} 0 ${thick}px,transparent ${thick}px ${thick + gap}px,${color} ${thick + gap}px);${style}"></div>`
const WORD = { W: 'فاز', D: 'تعادل', L: 'خسر' }
const COUNT = { W: 'فوز', D: 'تعادل', L: 'خسارة' }
/** Win is the filled chip, a draw is an outline, a loss is the dark one: told apart by shape as well as colour. */
const chip = (r, k, width) => {
  const look = { W: `background:${k.ink};color:${k.ground === '#FFFFFF' ? '#fff' : k.ground}`, D: `box-shadow:inset 0 0 0 4px ${k.ink}`, L: `background:${k.deep};color:${k.ink};opacity:.95` }[r]
  return `<span style="width:${width}px;text-align:center;font-family:${DISPLAY};font-size:46px;line-height:1.1;padding:13px 0 7px;border-radius:14px;${look}">${WORD[r]}</span>`
}
const tally = (data, size, win = 'inherit') => ['W', 'D', 'L'].map((r) => `<div style="flex:1;text-align:center;${r === 'W' ? `color:${win}` : ''}">${value(data.rows.filter((f) => f.result === r).length, size, 'display:block;line-height:.95')}<div style="font-family:${DISPLAY};font-size:46px;line-height:1.1">${COUNT[r]}</div></div>`).join('')
const matches = (ctx, data, k, chipOf) => data.rows.map((f) => `<div style="flex:1;min-height:0;display:flex;align-items:center;gap:26px;border-top:${ruleOn(k)}">${crest(ctx, f.opponent, 92)}<div style="flex:1;min-width:0">${print(f.opponentName, 64)}</div><span style="font-size:29px;opacity:.85">${esc(f.round)}</span>${value(f.score, 80, 'width:180px;text-align:center')}${chipOf(f.result)}</div>`).join('')

export function form(data, ctx) {
  const k = flat(data.club)
  const white = isWhite(data.club)
  const fill = white ? { ...solid(data.club), deep: k.ink } : k
  const chipOf = (r) => (white && r !== 'D' ? `<span style="width:160px;text-align:center;font-family:${DISPLAY};font-size:46px;line-height:1.1;padding:13px 0 7px;border-radius:14px;color:#fff;background:${r === 'W' ? fill.ground : k.ink}">${WORD[r]}</span>` : chip(r, k, 160))
  return shirtCard({ kit: k, label: data.label, body: `${head(ctx, data, 'آخر 5 ماتشات', `في الدوري، قبل ماتش ${data.next}`)}${white ? chest(k.trim, 26, 18, 'margin-top:18px') : ''}<div style="display:flex;flex-shrink:0;margin:${white ? 18 : 24}px 0 ${white ? 14 : 20}px">${tally(data, white ? 170 : 190, white ? k.trim : 'inherit')}</div><div style="flex:1;min-height:0;display:flex;flex-direction:column;margin-bottom:-20px">${matches(ctx, data, k, chipOf)}</div>` })
}

/* ── scorers ── */

const table = (ctx, rows, k) => `<div style="display:flex;flex-direction:column;flex:1;min-height:0"><div style="height:50px;display:flex;align-items:center;font-size:28px;opacity:.85"><span style="flex:1"></span><span style="width:130px;text-align:center">أهداف</span><span style="width:130px;text-align:center">أسيست</span></div>${rows.map((p) => `<div style="flex:1;min-height:0;display:flex;align-items:flex-end;gap:24px;border-top:${ruleOn(k)}">${player(ctx, p, 116, { tile: 'transparent', radius: 0 })}<div style="flex:1;min-width:0;align-self:center">${print(p.name, 62)}</div>${value(p.goals, 88, `width:130px;text-align:center;align-self:center;color:${k.pop}`)}${value(p.assists, 88, 'width:130px;text-align:center;align-self:center;opacity:.8')}</div>`).join('')}</div>`
/** The first man: his picture on the left, his goals on the right. */
const hero = (ctx, p, k, height, bg = 'transparent') => `<div style="position:relative;flex-shrink:0;height:${height}px;margin:0 -${SIDE}px;padding:0 ${SIDE}px;background:${bg};color:${k.ink};display:flex;align-items:center"><div style="flex:1;min-width:0;padding-inline-end:470px"><div style="width:470px">${print(p.name, 90)}<div style="display:flex;align-items:baseline;gap:18px;font-family:${DISPLAY};color:${k.pop}">${value(p.goals, 230, 'line-height:.92')}<span style="font-size:58px">${counted(p.goals, 'هدف')}</span></div>${p.assists ? `<div style="font-size:34px">و${esc(p.assists)} أسيست</div>` : ''}</div></div><div style="position:absolute;left:20px;bottom:-3px">${player(ctx, p, 450, { tile: 'transparent', radius: 0 })}</div></div>`

export function scorers(data, ctx) {
  const k = flat(data.club)
  const white = isWhite(data.club)
  const [top, ...rest] = data.rows
  const lines = white ? `<div style="position:relative;height:0">${chest(k.trim, 36, 24, 'position:absolute;inset-inline:0;top:-98px')}</div>` : ''
  // On the white shirt the two lines run behind him at chest height, so he is drawn after them.
  const man = white ? `<div style="position:relative;flex-shrink:0;height:470px">${lines.replace('height:0', 'position:absolute;inset-inline:0;bottom:0;height:0')}<div style="position:absolute;inset-inline:0;bottom:0">${hero(ctx, top, k, 470).replace('font-size:230px', 'font-size:200px').replace('align-items:center"><div style="flex:1', 'align-items:flex-start"><div style="flex:1')}</div></div>` : hero(ctx, top, k, 440)
  return shirtCard({ kit: k, label: data.label, bottom: 0, body: `${head(ctx, data, `هدافين ${data.clubName}`, 'في الدوري الموسم ده')}<div style="flex:1"></div>${man}<div style="height:414px;flex-shrink:0;display:flex;margin:0 -${SIDE}px;padding:0 ${SIDE}px;background:${white ? '#fff' : k.deep}">${table(ctx, rest, k)}</div>` })
}
