import { describe, expect, it } from 'vitest'
import type { Days } from './days'
import { rewardFor, typingXp } from './rewards'

const now = new Date(2026, 0, 5, 12)
const earned = (change: Partial<Parameters<typeof rewardFor>[0]> = {}) =>
  rewardFor({ days: {}, now, dailySeconds: 60, accuracy: 100, goal: 'casual', ...change })
const day = (xp: number) => ({ seconds: 60, tests: 1, xp })

describe('XP', () => {
  it('is for time and accuracy', () => {
    expect(typingXp(60, 100)).toBe(20)
    expect(typingXp(30, 80)).toBe(8)
    expect(typingXp(60, 0)).toBe(0)
  })

  it('has a bonus from 95% accuracy', () => {
    expect(earned({ accuracy: 95 })).toMatchObject({ typing: 19, accuracy: 9, total: 28 })
    expect(earned({ accuracy: 94.99 })).toMatchObject({ typing: 18, accuracy: 0, total: 18 })
  })

  it('is not earned by a test that adds no daily time', () => {
    expect(earned({ dailySeconds: 0 })).toBeUndefined()
  })

  it.each([
    [0, 1, { newStars: 1, stars: 10, firstPass: true, allStars: false }],
    [0, 3, { newStars: 3, stars: 30, firstPass: true, allStars: true }],
    [2, 3, { newStars: 1, stars: 10, firstPass: false, allStars: true }],
    [3, 3, { newStars: 0, stars: 0, firstPass: false, allStars: false }],
    [2, 1, { newStars: 0, stars: 0, firstPass: false, allStars: false }],
  ])('has a bonus for new stars: from %i to %i', (before, stars, expected) => {
    expect(earned({ lessonStars: { before, now: stars } })).toMatchObject(expected)
  })
})

describe('the daily goal', () => {
  const reachedAfter = (xp: number) => earned({ days: { '2026-01-05': day(xp) } })?.goalReached

  it('is reached only by the test that gets there', () => {
    expect([19, 20, 49, 50].map(reachedAfter)).toEqual([false, true, true, false])
  })

  it('is never reached when it is off', () => {
    expect(earned({ goal: 'off' })).toMatchObject({ goal: 0, goalReached: false })
  })
})

it('goes on with the streak on the first test of the day only', () => {
  const earlier: Days = { '2026-01-03': day(1), '2026-01-04': day(1) }
  expect(earned()?.streak).toBe(1)
  expect(earned({ days: earlier })?.streak).toBe(3)
  expect(earned({ days: { ...earlier, '2026-01-05': day(1) } })?.streak).toBeUndefined()
})
