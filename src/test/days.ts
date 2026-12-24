/** What was typed on one day, whether or not it counted for the history. */
export type Day = { seconds: number; tests: number; xp: number }

/** By local date, such as "2026-01-31". */
export type Days = Readonly<Record<string, Day>>

export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function dateOf(key: string): Date {
  const [year = NaN, month = NaN, day = NaN] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Counts calendar days, as a day isn't always 24 hours long. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function addTest(days: Days, at: Date, { seconds, xp }: Pick<Day, 'seconds' | 'xp'>): Days {
  const key = dayKey(at)
  const old = days[key] ?? { seconds: 0, tests: 0, xp: 0 }
  return { ...days, [key]: { seconds: old.seconds + seconds, tests: old.tests + 1, xp: old.xp + xp } }
}

/**
 * Takes the larger of two records of the same day. They mostly describe the same tests,
 * so adding them up would count those twice, for instance when a backup is imported again.
 */
export function mergeDays(...all: Days[]): Days {
  const result: Record<string, Day> = {}
  for (const [key, day] of all.flatMap((days) => Object.entries(days))) {
    const old = result[key] ?? day
    result[key] = {
      seconds: Math.max(old.seconds, day.seconds),
      tests: Math.max(old.tests, day.tests),
      xp: Math.max(old.xp, day.xp),
    }
  }
  return result
}

/** Days in a row. The current streak still stands when only today is missing. */
export function streaks(days: Days, today: Date): { current: number; longest: number } {
  let current = 0
  let date = days[dayKey(today)] ? today : addDays(today, -1)
  for (; days[dayKey(date)]; date = addDays(date, -1)) current++

  let longest = 0
  let run = 0
  let expected = ''
  for (const key of Object.keys(days).sort()) {
    run = key === expected ? run + 1 : 1
    longest = Math.max(longest, run)
    expected = dayKey(addDays(dateOf(key), 1))
  }
  return { current, longest }
}

/** The days of the latest weeks up to today, in columns of one week that start on Sunday. */
export function calendarWeeks(today: Date, weeks: number): Date[][] {
  const start = addDays(today, -today.getDay() - 7 * (weeks - 1))
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)).filter((date) => date <= today),
  )
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`
}
