/**
 * The words a card carries that are not data: the gameweek's name, a kickoff time, a deadline
 * read aloud.
 *
 * They live in `copy.json` rather than in string literals here so they read as copy and change as
 * a reviewed diff, the way `copy-rules.json` already works for captions.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const COPY = JSON.parse(
  readFileSync(fileURLToPath(new URL('./copy.json', import.meta.url)), 'utf8'),
)

const CAIRO_HM = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
})

const CAIRO_WEEKDAY = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Africa/Cairo',
  weekday: 'short',
})

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

const cairoHourMinute = (iso) => {
  const [hour, minute] = CAIRO_HM.format(new Date(iso)).split(':').map(Number)
  return { hour, minute }
}

/**
 * "الجولة التالتة" up to ten, then "الجولة 11".
 *
 * The card designs and every approved sample spell the early ones out; past ten the Egyptian
 * ordinals get unwieldy on a card, and the app's own copy already says «الجولة {n}».
 */
export function gameweekLabel(gw) {
  const ordinal = COPY.gameweekOrdinals[String(gw)] ?? String(gw)
  return COPY.gameweekLabel.replace('{ordinal}', ordinal)
}

/** Left-to-right mark: keeps «5:00 PM» from reading «PM 5:00» inside an Arabic line. */
const LRM = '\u200E'

/**
 * A Cairo clock time as people read it: 12-hour with English AM/PM. 17:00 Cairo is "5:00 PM".
 * Owner call 2026-12-17: never 24-hour, never a period word (العصر, بالليل…).
 */
export function kickoffTime(iso) {
  const { hour, minute } = cairoHourMinute(iso)
  return clock12(hour, minute)
}

/** "22:30" → "10:30 PM", for slot times written in 24-hour config. */
export const slotClock = (hm) => {
  const [hour, minute] = hm.split(':').map(Number)
  return clock12(hour, minute)
}

function clock12(hour, minute) {
  const twelve = hour % 12 === 0 ? 12 : hour % 12
  return `${twelve}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

/** A clock time to sit inside Arabic text (captions, sentences on a card), held left-to-right. */
export const inlineClock = (time) => `${LRM}${time}${LRM}`

/** A deadline as a caption says it: «الاتنين 4:00 PM», the time held left-to-right. */
export function deadlinePhrase(iso) {
  return `${cairoDay(iso)} ${inlineClock(kickoffTime(iso))}`
}

/** The same deadline for a v1 card slot, which lays the text out itself: no direction marks. */
export function deadlineCardPhrase(iso) {
  return `${cairoDay(iso)} ${kickoffTime(iso)}`
}

const CAIRO_DMY = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  day: 'numeric',
  month: 'numeric',
})

/** The Cairo weekday as the cards say it: «الاتنين». */
export function cairoDay(iso) {
  return COPY.cairoDays[WEEKDAY_INDEX[CAIRO_WEEKDAY.format(new Date(iso))]]
}

/** The Cairo calendar date as the cards say it: «22 ديسمبر». */
export function cairoDate(iso) {
  const [day, month] = CAIRO_DMY.format(new Date(iso)).split('/').map(Number)
  return `${day} ${COPY.cairoMonths[month - 1]}`
}

/**
 * «جولة» · «جولتين» · «3 جولات» · «11 جولة», for «ترتيب الدوري بعد جولتين».
 *
 * Arabic takes the plural from 3 to 10 and the singular from 11 up; «11 جولات» is wrong.
 */
export function roundCount(n) {
  if (n === 1) return 'جولة'
  if (n === 2) return 'جولتين'
  return n <= 10 ? `${n} جولات` : `${n} جولة`
}

/**
 * «ساعة» · «ساعتين» · «6 ساعات» — how long is left before the deadline, from a given slot.
 *
 * Computed, never written down. «الديدلاين كمان ساعتين» is true of a 14:00 post against a 16:00
 * deadline and false of the same post in GW18, whose deadline is 20:30. The runbook records
 * exactly this going wrong: on 2026-08-26 a queued card still read «فاضل ساعة» after the deadline
 * moved. Floored, so the number is never larger than the time actually remaining.
 */
export function hoursUntil(fromIso, deadlineIso) {
  const hours = Math.floor((Date.parse(deadlineIso) - Date.parse(fromIso)) / 3_600_000)
  if (hours <= 1) return 'ساعة'
  if (hours === 2) return 'ساعتين'
  return `${hours} ساعات`
}
