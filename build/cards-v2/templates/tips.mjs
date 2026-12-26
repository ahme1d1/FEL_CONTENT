/** Before the deadline, in the gold kit: captain, prices, absentees, picks, ownership and the run of fixtures. */

import { DISPLAY, SIDE, esc, shirtCard } from '../theme.mjs'
import { NIGHT, clubKit, onDark, plain } from '../kits.mjs'
import { NUM, counted, crest, facts, ltr, player, print, title } from './parts.mjs'

const value = (v, size, style = '') => ltr(esc(v), `font-family:${DISPLAY};font-size:${size}px;line-height:1;${NUM};${style}`)

/* ── players side by side, each a stripe of his own club ── */

export function stripes(ctx, rows, foot, head = () => '') {
  const width = Math.floor(1080 / rows.length)
  return `<div style="flex:1;min-height:0;display:flex;margin:22px -${SIDE}px -34px">${rows.map((p, i) => {
    const k = clubKit(p.club)
    return `<div style="position:relative;width:${width}px;background:${k.ground};color:${k.ink};text-align:center;display:flex;flex-direction:column">${head(p, i, k)}<div style="margin-top:auto;display:flex;justify-content:center">${player(ctx, p, width, { tile: 'transparent', radius: 0 })}</div><div style="background:${k.deep};padding:16px 14px 18px;margin-top:-6px;position:relative">${print(p.name, 56)}<div style="font-size:28px;line-height:1.35">${facts([p.clubName, p.pos], 'justify-content:center')}</div>${foot(p, k)}</div></div>`
  }).join('')}</div>`
}

export function differentials(data, ctx) {
  const head = (p, i, k) => `<div style="padding-top:26px">${value(p.sel, 116, `display:block;color:${k.pop}`)}<div style="font-size:28px;line-height:1.3">من المدربين معاهم</div></div>`
  return shirtCard({ kit: NIGHT, tag: 'ديفرنشال', label: data.label, body: `${title('محدش واخد باله منهم', `متوسط نقط عالي وأقل من ${data.ceiling} من المدربين معاهم`, 134)}${stripes(ctx, data.rows, (p) => `<div style="display:flex;justify-content:center;align-items:baseline;gap:12px;font-size:27px;margin-top:6px">متوسط نقطه ${value(p.form, 54)}</div><div style="font-size:27px">السعر ${esc(p.price)}</div>`, head)}` })
}

export function bestPicks(data, ctx) {
  const tiles = data.picks.map((p) => {
    const k = clubKit(p.club)
    return `<div style="position:relative;background:${k.ground};color:${k.ink};overflow:hidden;display:flex;flex-direction:column;padding:22px 30px 18px"><div style="position:absolute;left:0;bottom:0">${player(ctx, p, 290, { tile: 'transparent', radius: 0 })}</div>
      <div style="position:relative;font-family:${DISPLAY};font-size:52px;line-height:1.1;color:${k.pop}">${esc(p.pos)}</div><div style="position:relative;width:100%">${print(p.name, 72)}</div><div style="position:relative;font-size:29px;line-height:1.4">${esc(p.clubName)}<br>السعر ${esc(p.price)}</div>
      <div style="position:relative;margin-top:auto">${value(p.form, 108, `color:${k.pop}`)}<div style="font-size:26px;line-height:1.2">متوسط نقطه</div></div></div>`
  })
  return shirtCard({ kit: NIGHT, tag: 'أحسن اختيارات', label: data.label, body: `${title('الأقوى في كل مركز', '', 150)}<div style="flex:1;min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:12px;margin:20px -${SIDE}px -34px">${tiles.join('')}</div>` })
}

export function mostSelected(data, ctx) {
  const rows = data.rows.map((p) => {
    const k = clubKit(p.club)
    const share = Math.max(2, Math.min(100, Number(p.share)))
    return `<div style="flex:1;min-height:0;display:flex;align-items:flex-end;margin-inline-start:-${SIDE}px"><div style="position:relative;z-index:1">${player(ctx, p, 160, { tile: k.ground, radius: 0, rise: 0.3 })}</div>
      <div style="flex:1;min-width:0"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:20px;padding-inline-start:22px"><div style="flex:1;min-width:0">${print(p.name, 60)}</div><span style="font-size:28px">${esc(p.clubName)}</span>${value(`${p.sel}%`, 68)}</div><div style="height:58px;background:rgba(255,255,255,.13)"><div style="height:58px;width:${share}%;background:${onDark(p.club)}"></div></div></div></div>`
  })
  return shirtCard({ kit: NIGHT, tag: 'الأكتر اختيارًا', label: data.label, body: `${title('الكل معاهم', 'نسبة المدربين اللي اختاروا كل لاعب', 190)}<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:12px">${rows.join('')}</div>` })
}

/* ── the season's best, in the leader's own kit ── */

export function leaders(data, ctx) {
  const [lead, ...rest] = data.rows
  const k = plain(clubKit(lead.club))
  const photo = (r) => data.photos.find((p) => p.name === r.name)?.photo ?? null
  const rows = rest.map((r, i) => `<div style="flex:1;display:flex;align-items:center;gap:22px;${i ? 'border-top:2px solid ${k.ink}33' : ''}">${crest(ctx, r.club, 58)}<div style="flex:1;min-width:0">${print(r.name, 52)}</div><span style="font-size:29px;opacity:.9">${esc(r.points)} نقطة</span>${value(r.value, 74, `width:96px;text-align:center;color:${k.pop}`)}</div>`)
  const LOW = 118 + rest.length * 84 + 20
  return shirtCard({
    kit: k, tag: data.tag, label: data.label,
    under: `<div style="position:absolute;left:0;bottom:${LOW}px;width:480px;margin-bottom:-6px">${player(ctx, { ...lead, photo: photo(lead) }, 480, { tile: 'transparent', radius: 0 })}</div><div style="position:absolute;inset-inline:0;bottom:118px;height:${LOW - 118}px;background:${k.deep}"></div>`,
    body: `${print(data.title, 150, 'line-height:1.05')}<div style="width:540px;margin-top:6px">${print(lead.name, 92)}<div style="display:flex;align-items:baseline;gap:22px;font-family:${DISPLAY};color:${k.pop}">${value(lead.value, 330, 'line-height:.9')}<span style="font-size:66px;line-height:1">${esc(counted(lead.value, data.unit))}</span></div></div>
      <div style="position:absolute;inset-inline:${SIDE}px;bottom:-24px;height:${rest.length * 84}px;display:flex;flex-direction:column;color:${k.ink}">${rows.join('')}</div>`,
  })
}
