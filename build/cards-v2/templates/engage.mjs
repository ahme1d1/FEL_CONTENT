/** Over to you, in the sky kit: quiz, comparison, vote and the app. Plus the season's managers and the round in numbers. */

import { DISPLAY, SIDE, esc, shirtCard, storeButtons } from '../theme.mjs'
import { GOLD, NAVY, NIGHT, clubKit, plain } from '../kits.mjs'
import { NUM, crest, facts, ltr, player, print } from './parts.mjs'

const value = (v, size, style = '') => ltr(esc(v), `font-family:${DISPLAY};font-size:${size}px;line-height:1;${NUM};${style}`)

const clueList = (clues, ink, bg) => `<div style="display:flex;flex-direction:column;gap:12px">${clues.map((c) => `<div style="display:flex;align-items:center;gap:24px;background:${bg};color:${ink};border-radius:18px;padding:12px 26px;min-height:92px"><span style="font-family:${DISPLAY};font-size:60px;line-height:1.1;width:44px;text-align:center">${esc(c.n)}</span><span style="font-size:37px;font-weight:700;line-height:1.35">${esc(c.text)}</span></div>`).join('')}</div>`

export function quizAnswer(data, ctx) {
  const k = plain(clubKit(data.club))
  return shirtCard({
    kit: k, tag: 'إجابة الفزورة', label: '',
    under: `<div style="position:absolute;left:0;top:176px">${player(ctx, data, 510, { tile: 'transparent', radius: 0 })}</div><div style="position:absolute;inset-inline:0;top:700px;bottom:118px;background:${k.deep}"></div>`,
    body: `<div style="width:490px;padding-top:70px">${data.name.split(' ').map((w) => print(w, 150, 'line-height:1')).join('')}<div style="display:flex;align-items:center;gap:20px;margin-top:24px">${crest(ctx, data.club, 104)}<div style="font-size:38px;font-weight:700;line-height:1.35">${esc(data.clubName)}<br>${esc(data.pos)}</div></div></div><div style="margin-top:auto">${clueList(data.clues, k.ink, 'rgba(255,255,255,.14)')}</div>`,
  })
}

export function compare(data, ctx) {
  const [a, b] = [clubKit(data.a.club), clubKit(data.b.club)]
  const man = (p, k) => `<div style="width:540px;color:${k.ink};text-align:center;display:flex;flex-direction:column;align-items:center"><div>${player(ctx, p, 400, { tile: 'transparent', radius: 0 })}</div><div style="align-self:stretch;background:${k.deep};padding:14px 24px 10px;margin-top:-6px;position:relative">${print(p.name, 78)}${facts([p.clubName, p.pos], 'font-size:32px;justify-content:center')}</div></div>`
  const cell = (v, win, k) => `<div style="text-align:center;color:${k.ink}"><span style="display:inline-block;min-width:150px;border-radius:14px;padding:5px 22px 0;${win ? `background:${GOLD.ground};color:${GOLD.ink}` : ''}">${value(v, 58)}</span></div>`
  return shirtCard({
    kit: a, left: b, tag: 'مقارنة', label: data.label,
    body: `<div style="display:flex;margin:14px -${SIDE}px 0;flex-shrink:0">${man(data.a, a)}${man(data.b, b)}</div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:space-evenly;margin:0 -${SIDE}px 110px">${data.rows.map((r) => `<div style="display:grid;grid-template-columns:1fr 230px 1fr;align-items:center">${cell(r.a, r.win === 'a', a)}<div style="background:${NAVY.deep};color:#fff;border-radius:12px;font-size:28px;padding:8px 0;text-align:center">${esc(r.label)}</div>${cell(r.b, r.win === 'b', b)}</div>`).join('')}</div>
      <div style="position:absolute;inset-inline:0;bottom:-34px;height:124px;background:${NIGHT.ground};color:#fff;padding:0 ${SIDE}px;display:flex;align-items:center"><div style="flex:1;min-width:0;text-align:center">${print('هتختار مين؟', 72)}</div></div>`,
  })
}

/* ── the app ── */

export function joinApp(data, ctx) {
  const phone = `<div style="position:absolute;left:50%;top:474px;width:600px;height:760px;margin-left:-300px;border-radius:70px 70px 0 0;border:18px solid #0B1020;border-bottom:0;background:#0B1420;overflow:hidden"><img src="${ctx.appShot('squad.jpg')}" alt="" style="display:block;width:118%;margin-inline-start:-9%;margin-top:-50%"></div>`
  return shirtCard({
    kit: GOLD, strip: false, tag: 'العب معانا', label: 'ببلاش', bottom: 0, under: `${phone}<div style="position:absolute;inset-inline:0;bottom:0;height:206px;background:${NAVY.deep};display:flex;align-items:center;justify-content:center">${storeButtons(1.6)}</div>`,
    body: `${print('اعمل فريقك', 190, 'text-align:center;line-height:.98')}${print('في فانتازي الدوري المصري', 104, 'text-align:center')}`,
  })
}
