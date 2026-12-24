import { type Days, dayKey, streaks } from './days'
import { BONUS_ACCURACY } from './lesson-progress'

// What a finished test earns. This only decides; storing it is up to the caller.

/** XP to earn in a day. */
export const goals = { off: 0, casual: 50, regular: 100, serious: 200, intense: 400 } as const
export type Goal = keyof typeof goals

const XP_PER_MINUTE = 20
const XP_PER_STAR = 10

/** Rounded down, so that tests added up never come to more than their time together. */
export const typingXp = (seconds: number, accuracy: number): number =>
  Math.floor((seconds / 60) * XP_PER_MINUTE * (accuracy / 100))

export type Reward = {
  /** XP for the time typed. */
  typing: number
  /** XP for typing it accurately. */
  accuracy: number
  /** XP for new stars. */
  stars: number
  total: number
  /** Stars that the lesson didn't have before. */
  newStars: number
  /** The lesson has three stars for the first time. */
  allStars: boolean
  /** It's the lesson's first pass. */
  firstPass: boolean
  /** XP of the day before this test. */
  before: number
  /** The day's goal in XP, or 0 without one. */
  goal: number
  goalReached: boolean
  /** Days in a row, if this was the first test of the day. */
  streak?: number
}

type Earned = {
  /** The days before this test. */
  days: Days
  now: Date
  dailySeconds: number
  accuracy: number
  /** For a lesson: the stars of its best attempt so far, and of this one. */
  lessonStars?: { before: number; now: number }
  goal: Goal
}

/** Undefined for a test that adds no daily time. */
export function rewardFor({ days, now, dailySeconds, accuracy, lessonStars, goal }: Earned): Reward | undefined {
  if (dailySeconds <= 0) return undefined
  const typing = typingXp(dailySeconds, accuracy)
  const bonus = accuracy >= BONUS_ACCURACY ? Math.floor(typing / 2) : 0
  const { before: oldStars, now: stars } = lessonStars ?? { before: 0, now: 0 }
  const newStars = Math.max(0, stars - oldStars)
  const total = typing + bonus + newStars * XP_PER_STAR
  const today = days[dayKey(now)]
  const before = today?.xp ?? 0
  const target = goals[goal]
  return {
    typing,
    accuracy: bonus,
    stars: newStars * XP_PER_STAR,
    total,
    newStars,
    allStars: newStars > 0 && stars === 3,
    firstPass: newStars > 0 && oldStars === 0,
    before,
    goal: target,
    goalReached: before < target && before + total >= target,
    // The streak so far ends yesterday, and today goes on with it.
    streak: today ? undefined : streaks(days, now).current + 1,
  }
}
