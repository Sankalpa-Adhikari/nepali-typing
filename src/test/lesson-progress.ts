import { type Lesson, lessons } from '../nepali/lessons'

// What the typist has achieved in the lessons. This only decides; `lessonsStore` keeps it.

export type Attempt = { accuracy: number; wpm: number }

/** The best attempt at each lesson taken, by lesson id. */
export type LessonProgress = Record<string, Attempt>

/** Percent. Speed doesn't count. */
export const PASS_ACCURACY = 90

export const isPassed = (attempt: Pick<Attempt, 'accuracy'> | undefined) => (attempt?.accuracy ?? 0) >= PASS_ACCURACY

/** The accuracy from which even an ordinary test earns extra, and a lesson its second star. */
export const BONUS_ACCURACY = 95

/** The accuracy for each star of a lesson. One star is the same as a pass. */
export const starAccuracy = [PASS_ACCURACY, BONUS_ACCURACY, 98] as const

/** 0-3 stars. */
export const starsOf = (attempt: Pick<Attempt, 'accuracy'> | undefined): number =>
  starAccuracy.filter((accuracy) => (attempt?.accuracy ?? 0) >= accuracy).length

/** Accuracy comes first in a lesson; speed only decides between equals. */
export const beats = (attempt: Attempt, best: Attempt | undefined) =>
  !best || attempt.accuracy > best.accuracy || (attempt.accuracy === best.accuracy && attempt.wpm > best.wpm)

/** Where to go on with the lessons. Undefined once all are passed. */
export const firstNotPassed = (progress: LessonProgress): Lesson | undefined =>
  lessons.find(({ id }) => !isPassed(progress[id]))

/** Where to go after passing a lesson: on to the next one not passed, then back to any skipped. */
export function nextLesson(progress: LessonProgress, passedId: string): Lesson | undefined {
  const index = lessons.findIndex(({ id }) => id === passedId)
  return [...lessons.slice(index + 1), ...lessons.slice(0, Math.max(0, index))].find(
    ({ id }) => !isPassed(progress[id]),
  )
}
