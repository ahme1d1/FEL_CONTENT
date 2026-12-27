/** The riddle with the man himself in shadow, and the round's numbers as four blocks of colour. */

import { APP } from '../app-colours.mjs'
import { DISPLAY, HEM, SIDE, esc, shirtCard } from '../theme.mjs'
import { NIGHT, clubKit } from '../kits.mjs'
import { NUM, clock, counted, print } from './parts.mjs'
import { DARK, YELLOW } from './faces.mjs'

/** The shadow is the player's own photo with the light turned off, so it is a real clue. */
export function quizShadow(data, ctx) {
  const src = data.photo ? ctx.cutout(data.photo) : null
  const cut = 660
  const clue = (c) => `<div style="flex:1;min-height:0;display:flex;align-items:center;gap:30px;border-top:3px solid rgba(255,255,255,.16)"><span style="width:60px;flex-shrink:0;text-align:center;font-family:${DISPLAY};font-size:84px;line-height:1;color:${YELLOW}">${esc(c.n)}</span><div style="flex:1;min-width:0">${print(String(c.text).replace(' · ', '، '), 60)}</div></div>`
  const shadow = src ? `<img src="${esc(src)}" alt="" style="position:absolute;left:10px;top:${cut - 500}px;width:500px;filter:brightness(0)">` : ''
  return shirtCard({
    kit: { ...NIGHT, ink: DARK }, label: 'فزورة', top: cut + 26, bottom: 16,
    under: `<div style="position:absolute;inset-inline:0;top:0;height:${cut}px;background:${YELLOW};overflow:hidden">${shadow}</div><div style="position:absolute;right:${SIDE}px;top:206px;width:470px;color:${DARK}">${print('مين', 270, 'line-height:.95')}${print('اللاعب ده؟', 158, 'line-height:1.1')}</div>`,
    body: `<div style="flex:1;min-height:0;display:flex;flex-direction:column;color:#fff">${data.clues.map(clue).join('')}<div style="flex-shrink:0;height:72px;margin-top:4px;display:flex;align-items:center;justify-content:center;gap:16px;font-family:${DISPLAY};font-size:44px;color:${YELLOW}">الإجابة النهارده ${clock(data.answerAt, 48)}</div></div>`,
  })
}

const BLOCKS = [['#12834A', '#FFFFFF'], [YELLOW, DARK], [APP.surface2, '#FFFFFF'], ['#B81730', '#FFFFFF']]
export function numbersFlat(data, ctx) {
  const star = data.topPlayer
  const k = star ? clubKit(star.club) : null
  const src = star?.photo ? ctx.cutout(star.photo) : null
  const strip = star ? 236 : 0
  const block = (t, i) => { const [bg, ink] = BLOCKS[i % BLOCKS.length]; return `<div style="background:${bg};color:${ink};display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;padding:0 20px"><div style="font-family:${DISPLAY};font-size:270px;line-height:252px;height:210px;${NUM}">${esc(t.value)}</div><div style="width:100%;text-align:center">${print(counted(t.value, t.label), 64)}</div></div>` }
  return shirtCard({
    kit: NIGHT, label: data.label, top: 126, bottom: strip,
    body: `<div style="flex-shrink:0">${print('الجولة في أرقام', 168, 'line-height:1.1')}</div><div style="flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:minmax(0,1fr);gap:8px;margin:34px -${SIDE}px 8px">${data.tiles.map(block).join('')}</div>`,
    under: star ? `<div style="position:absolute;inset-inline:0;bottom:${HEM}px;height:${strip}px;background:${k.pattern === 'hoops' ? '#fff' : k.ground};color:${k.ink};display:flex;align-items:center;gap:30px;padding:0 ${SIDE}px 0 330px;z-index:2">${src ? `<img src="${esc(src)}" alt="" style="position:absolute;left:30px;bottom:0;width:270px">` : ''}<div style="flex:1;min-width:0"><div style="font-size:33px">أعلى لاعب نقط</div>${print(star.name, 92, 'line-height:1.12')}</div><div style="font-family:${DISPLAY};font-size:170px;line-height:1;padding-top:20px;color:${k.pop}">${esc(star.points)}</div></div>` : '',
  })
}
