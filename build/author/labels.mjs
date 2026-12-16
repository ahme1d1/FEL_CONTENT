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

/** A kickoff as the matchday card writes it: 12-hour, no period. 17:00 Cairo is "5:00". */
export function kickoffTime(iso) {
  const { hour, minute } = cairoHourMinute(iso)
  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')}`
}

/** The part of the day a Cairo hour falls in, in Egyptian: الصبح · الضهر · العصر · بالليل. */
export function clockPeriod(hour) {
  const band = COPY.clockPeriods.find((p) => hour >= p.from && hour <= p.to)
  if (!band) throw new Error(`No clock period covers hour ${hour}.`)
  return band.word
}

/**
 * A deadline read the way it is said out loud: "الاتنين 4 العصر".
 *
 * Minutes are spoken only when there are any, because every deadline this season falls on the
 * hour and "4:00 العصر" reads like a train timetable.
 */
export function deadlinePhrase(iso) {
  const { hour, minute } = cairoHourMinute(iso)
  const day = COPY.cairoDays[WEEKDAY_INDEX[CAIRO_WEEKDAY.format(new Date(iso))]]
  const twelve = hour % 12 === 0 ? 12 : hour % 12
  const clock = minute === 0 ? `${twelve}` : `${twelve}:${String(minute).padStart(2, '0')}`
  return `${day} ${clock} ${clockPeriod(hour)}`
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

/** The Cairo hour of an instant, for `clockPeriod`. */
export const cairoHour = (iso) => cairoHourMinute(iso).hour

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
