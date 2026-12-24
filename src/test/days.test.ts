import { describe, expect, it } from 'vitest'
import { addTest, calendarWeeks, dayKey, type Days, formatDuration, mergeDays, streaks } from './days'
import { at } from '../util'

const day = { seconds: 60, tests: 1, xp: 20 }
const on = (...keys: string[]): Days => Object.fromEntries(keys.map((key) => [key, day]))

describe('days', () => {
  it('adds tests up by local date', () => {
    let days = addTest({}, new Date(2026, 0, 31, 23, 59), { seconds: 30, xp: 9 })
    days = addTest(days, new Date(2026, 0, 31, 0, 1), { seconds: 15, xp: 4 })
    days = addTest(days, new Date(2026, 1, 1, 0, 0), { seconds: 10, xp: 3 })
    expect(days).toEqual({
      '2026-01-31': { seconds: 45, tests: 2, xp: 13 },
      '2026-02-01': { seconds: 10, tests: 1, xp: 3 },
    })
  })

  it('merges without counting twice', () => {
    const a: Days = { '2026-01-01': { seconds: 90, tests: 2, xp: 35 }, '2026-01-02': day }
    const b: Days = { '2026-01-01': day, '2026-01-03': day }
    expect(mergeDays(a, b)).toEqual({ ...a, '2026-01-03': day })
    expect(mergeDays(a, a)).toEqual(a)
  })

  it('counts streaks across months and years', () => {
    const days = on('2025-12-30', '2025-12-31', '2026-01-01', '2026-02-28', '2026-03-01')
    expect(streaks(days, new Date(2026, 2, 1, 12))).toEqual({ current: 2, longest: 3 })
    // Today can still be added.
    expect(streaks(days, new Date(2026, 2, 2, 12)).current).toBe(2)
    expect(streaks(days, new Date(2026, 2, 3, 12)).current).toBe(0)
    expect(streaks({}, new Date())).toEqual({ current: 0, longest: 0 })
  })

  it('lays weeks out from Sunday, ending today', () => {
    const weeks = calendarWeeks(new Date(2026, 11, 22, 12), 53) // a Tuesday
    expect(weeks).toHaveLength(53)
    expect(weeks.every((week) => at(week, 0).getDay() === 0)).toBe(true)
    expect(at(weeks, 52).map(dayKey)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22'])
    const keys = weeks.flat().map(dayKey)
    expect(new Set(keys).size).toBe(52 * 7 + 3)
  })

  it('writes durations', () => {
    expect([0, 45.4, 60, 719, 3600, 3900].map(formatDuration)).toEqual([
      '0 s',
      '45 s',
      '1 min',
      '11 min',
      '1 h',
      '1 h 5 min',
    ])
  })
})
