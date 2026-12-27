/** The official line-up as the clubs post it: one big star, the eleven with their numbers, and the bench under them. */

import { DISPLAY, HEM, esc, shirtCard } from '../theme.mjs'
import { clubKit } from '../kits.mjs'
import { NUM, clock, crest, print, shirt } from './parts.mjs'
import { DARK, YELLOW } from './faces.mjs'
import { pixels } from './pixels.mjs'
import { pickStar } from './star.mjs'

/** Goalkeeper first, as a team sheet reads. */
const sheet = (data) => [...data.lines].reverse().flat()
const captainC = (size) => `<span style="flex-shrink:0;width:${size}px;height:${size}px;border-radius:50%;background:${YELLOW};color:${DARK};font-size:${Math.round(size * 0.78)}px;line-height:${Math.round(size * 1.12)}px;text-align:center">C</span>`
/** Zamalek's squares are red on white; every other club's are its own darker shade. */
const cloth = (k) => (k.pattern === 'hoops' ? [k.trim, '#9E0015'] : [k.deep, k.trim !== k.ink ? k.trim : null])

/**
 * The star. A studio photo stands from the waist up, as the clubs show it. A small app photo is kept small enough to
 * stay sharp: past about 600 pixels it goes soft.
 */
const SOFT_AT = 600
/** The substitutes keep clear of a studio figure's arm, which reaches further across than a small photo. */
const BESIDE_STUDIO = 424
const studioOf = (ctx, star) => ctx.side?.(star.photo) ?? ctx.full?.(star.photo) ?? null
function figure(ctx, star) {
  const studio = studioOf(ctx, star)
  return studio
    ? `<div style="position:absolute;left:-262px;top:350px;width:1080px;height:${1350 - HEM - 350}px;overflow:hidden"><img src="${esc(studio)}" alt="" style="display:block;width:1080px"></div>`
    : `<img src="${esc(ctx.cutout(star.photo))}" alt="" style="position:absolute;left:-60px;bottom:${HEM - 4}px;width:${SOFT_AT}px">`
}

export function lineupPoster(data, ctx) {
  // The title runs across the top, so only a tone-on-tone cloth may stay behind it.
  const own = clubKit(data.club)
  const k = { ...own, pattern: own.pattern === 'hex' ? 'hex' : 'plain' }
  const men = sheet(data)
  const star = pickStar(men, { recent: data.recentStars ?? [], hasPhoto: (url) => Boolean(ctx.cutout(url)), hasLarge: (url) => Boolean(ctx.side?.(url) ?? ctx.full?.(url)) })
  const isStudio = Boolean(star && studioOf(ctx, star))
  const [main, second] = cloth(clubKit(data.club))
  const under = `${pixels(main, [{ x: 0, y: 470, reach: 21 }, { x: 0, y: 1000, reach: 24 }], { seed: 3, second, avoid: [{ x: 0, y: 0, w: 1080, h: 334 }, { x: 560, y: 0, w: 520, h: 1350 }] })}
    ${star ? figure(ctx, star) : `<div style="position:absolute;left:40px;bottom:${HEM + 60}px">${shirt(ctx, data.club, 620)}</div>`}`
  const row = (p) => `<div style="display:flex;align-items:center;gap:22px;height:53px;font-family:${DISPLAY};line-height:1"><span style="width:76px;flex-shrink:0;text-align:center;font-size:56px;color:${k.pop};${NUM}">${esc(p.number ?? '•')}</span><div style="flex:0 1 auto;min-width:0">${print(p.name, 53, 'line-height:1.05;padding-top:6px')}</div>${p.captain ? captainC(40) : ''}</div>`
  const subs = (data.subs ?? []).map((p) => `<span style="white-space:nowrap">${esc(p.name)}</span>`).join('، ')
  return shirtCard({
    kit: k, label: data.gameweek, top: 124, bottom: 22, under,
    body: `<div style="flex-shrink:0;height:190px;display:flex;align-items:center;gap:26px"><div style="flex:1;min-width:0">${print(`تشكيل ${data.clubName}`, 190, 'line-height:1.05')}</div></div>
      <div style="width:512px;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-between">
        <div style="display:flex;align-items:center;gap:18px;font-family:${DISPLAY};font-size:42px;line-height:1.1;flex-shrink:0">${crest(ctx, data.club, 74)}${data.opponent ? crest(ctx, data.opponent, 74) : ''}<span style="padding-top:6px;white-space:nowrap">${clock(data.time, 48)}</span></div>
        <div style="display:flex;flex-direction:column;gap:3px">${men.map(row).join('')}</div>
        ${subs ? `<div style="flex-shrink:0"><div style="font-family:${DISPLAY};font-size:38px;line-height:1.1;color:${k.pop}">البدلاء</div><div style="max-width:${isStudio ? BESIDE_STUDIO : 512}px;font-size:26px;font-weight:700;line-height:1.36">${subs}</div></div>` : ''}</div>`,
  })
}
