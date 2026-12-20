import type { KeyStat, KeyStats } from '../test/keys'
import type { PracticeWord } from '../test/review'
import { createStore, isRecord } from './store'

/** How well each character is typed, learned from every finished test. */
export const keyStatsStore = createStore<KeyStats>('keys', (raw) => {
  if (!isRecord(raw)) return {}
  return Object.fromEntries(
    Object.entries(raw).filter(
      (entry): entry is [string, KeyStat] =>
        isRecord(entry[1]) &&
        [entry[1].count, entry[1].miss, entry[1].ms].every(Number.isFinite) &&
        isRecord(entry[1].instead) &&
        Object.values(entry[1].instead).every(Number.isFinite),
    ),
  )
})

/** The words picked from a result to practise. */
export const practiceWordsStore = createStore<PracticeWord[]>('practice', (raw) =>
  Array.isArray(raw)
    ? raw.filter(
        (w): w is PracticeWord =>
          isRecord(w) && typeof w.word === 'string' && w.word !== '' && Number.isInteger(w.weight),
      )
    : [],
)

/** The best result of each lesson taken, by lesson id. */
export type LessonProgress = Record<string, { accuracy: number; wpm: number }>

export const lessonsStore = createStore<LessonProgress>('lessons', (raw) =>
  isRecord(raw)
    ? (Object.fromEntries(
        Object.entries(raw).filter(([, r]) => isRecord(r) && Number.isFinite(r.accuracy) && Number.isFinite(r.wpm)),
      ) as LessonProgress)
    : {},
)

/** Accuracy comes first in a lesson; speed only decides between equals. False if the browser couldn't keep it. */
export function recordLesson(id: string, accuracy: number, wpm: number): boolean {
  const old = lessonsStore.get()[id]
  const better = !old || accuracy > old.accuracy || (accuracy === old.accuracy && wpm > old.wpm)
  return !better || lessonsStore.set({ ...lessonsStore.get(), [id]: { accuracy, wpm } })
}
