/** The prize arrived: the winner's own message is the proof. The picture is the real chat, only cropped, never typed again. */

import { esc, shirtCard } from '../theme.mjs'
import { crest, print } from './parts.mjs'
import { YELLOW } from './faces.mjs'
import { pixels } from './pixels.mjs'
import { dress } from './winner.mjs'

const TITLE = 'التيشيرت وصل'
/** A window on the chat: `crop` is the part to show, in the picture's own pixels. */
const chatWindow = (chat, crop, width, style = '') => { const s = width / crop.w; return `<div style="position:relative;width:${width}px;height:${Math.round(crop.h * s)}px;overflow:hidden;background:#fff;${style}"><img src="${esc(chat.src)}" alt="" style="position:absolute;left:${-crop.x * s}px;top:${-crop.y * s}px;width:${chat.w * s}px"></div>` }
const whole = (chat) => ({ x: 0, y: 0, w: chat.w, h: chat.h })
/** A flat ring round the message that says it arrived. */
const ring = (chat, width) => { const s = width / chat.w; const r = chat.reply; return `<div aria-hidden="true" style="position:absolute;left:${(r.x - 9) * s}px;top:${(r.y - 9) * s}px;width:${(r.w + 18) * s}px;height:${(r.h + 18) * s}px;border:9px solid ${YELLOW};border-radius:999px"></div>` }
const frame = (data, rest) => { const { ground } = dress(data.club); return shirtCard({ kit: ground, tag: `جايزة ${data.round}`, label: '', ...rest(ground) }) }
const who = (ctx, data, size = 84) => `<div style="display:flex;align-items:center;gap:26px">${crest(ctx, data.club, 130)}<div style="flex:1;min-width:0">${print(data.name, size, 'line-height:1.1')}<div style="font-size:33px;line-height:1.35">بطل ${esc(data.round)}</div></div></div>`

/** A phone standing on the bottom strip with the chat on it. */
export const deliveredPhone = (data, ctx) => frame(data, (k) => {
  const width = 880
  return {
    top: 128, bottom: 0, under: pixels(k.deep, [{ x: 0, y: 1232, reach: 19 }, { x: 1080, y: 1232, reach: 19 }], { seed: 12 }),
    body: `<div style="flex-shrink:0;text-align:center">${print(TITLE, 230, 'line-height:1.08')}</div><div style="flex-shrink:0;margin-top:14px">${who(ctx, data, 92)}</div><div style="flex:1"></div>
      <div style="align-self:center;width:${width + 44}px;height:660px;background:#0C0D10;border-radius:74px 74px 0 0;padding:22px 22px 0"><div style="position:relative;height:100%;background:#fff;border-radius:54px 54px 0 0;overflow:hidden;padding-top:74px"><div style="position:absolute;top:22px;left:50%;width:180px;height:38px;margin-left:-90px;border-radius:99px;background:#0C0D10"></div><div style="position:relative">${chatWindow(data.chat, whole(data.chat), width)}<div style="position:absolute;inset:0">${ring(data.chat, width)}</div></div></div></div>`,
  }
})
