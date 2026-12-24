import type { KeyStat, KeyStats } from '../test/keys'
import { beats, type LessonProgress } from '../test/lesson-progress'
import type { PracticeWord } from '../test/review'
import type { Review, Reviews } from '../test/schedule'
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

/** The missed words that come back after some days. */
export const reviewStore = createStore<Reviews>('reviews', (raw) =>
  isRecord(raw)
    ? Object.fromEntries(
        Object.entries(raw).filter(
          (entry): entry is [string, Review] =>
            isRecord(entry[1]) &&
            Number.isInteger(entry[1].step) &&
            typeof entry[1].due === 'string' &&
            /^\d{4}-\d\d-\d\d$/.test(entry[1].due),
        ),
      )
    : {},
)

export const lessonsStore = createStore<LessonProgress>('lessons', (raw) =>
  isRecord(raw)
    ? (Object.fromEntries(
        Object.entries(raw).filter(([, r]) => isRecord(r) && Number.isFinite(r.accuracy) && Number.isFinite(r.wpm)),
      ) as LessonProgress)
    : {},
)

/** Keeps an attempt at a lesson if it's the best one. False if the browser couldn't keep it. */
export function recordLesson(id: string, accuracy: number, wpm: number): boolean {
  const progress = lessonsStore.get()
  const attempt = { accuracy, wpm }
  return !beats(attempt, progress[id]) || lessonsStore.set({ ...progress, [id]: attempt })
}
