// Calendar dates are plain text, "2026-02-26". They are never turned into times, which could
// move them by a day.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Feb 26" */
export function shortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number)
  return `${MONTHS[month - 1]} ${day}`
}

/** The computer's local date, as "2026-02-26" */
export function localDate(now = new Date()): string {
  const two = (number: number) => String(number).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** "Feb 26, 2026" */
export const longDate = (date: string) => `${shortDate(date)}, ${date.slice(0, 4)}`

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return localDate(new Date(year, month - 1, day + days))
}

/** A time from the server as local "2026-02-26T14:05", which date and time inputs use. */
export function localDateTime(moment: Date): string {
  const two = (number: number) => String(number).padStart(2, '0')
  return `${localDate(moment)}T${two(moment.getHours())}:${two(moment.getMinutes())}`
}

/** "Feb 26, 2026, 14:05", in local time */
export function dateTime(moment: string): string {
  const [date, time] = localDateTime(new Date(moment)).split('T')
  return `${longDate(date)}, ${time}`
}
