import { bareWord } from '../nepali/normalize'
import { addDays, dayKey } from './days'
import type { ReviewWord } from './review'

// Which missed words come back, and when. This only decides; `reviewStore` keeps it.

/** Days until a word comes back: after a mistake, and after typing it right each time it did. */
const GAPS = [1, 3, 7] as const

/** Enough for months, and small in storage. */
const MAX_WORDS = 500
/** Words in one review. */
export const REVIEW_SIZE = 20

export type Review = {
  /** Which of the gaps it's waiting for. */
  step: number
  /** The day from which it's due, such as "2026-01-31". */
  due: string
}

/** The words to review, by word. */
export type Reviews = Readonly<Record<string, Review>>

/**
 * Takes the words of a finished test into account. A mistake in a word, even one that was
 * corrected, brings it back tomorrow. Typing it right only counts when it's due: doing so
 * five times in a row on one day says little about next week.
 */
export function updateReviews(
  reviews: Reviews,
  typed: ReviewWord[],
  now: Date,
  isKnown: (word: string) => boolean,
): Reviews {
  const missed = new Set<string>()
  const right = new Set<string>()
  for (const { word: text, typed: result, misses } of typed) {
    const word = bareWord(text)
    if (!isKnown(word)) continue
    if (misses > 0) missed.add(word)
    // Otherwise it was cut off by the end of the test.
    else if (result === text) right.add(word)
  }
  const next: Record<string, Review> = { ...reviews }
  const inDays = (step: number) => ({ step, due: dayKey(addDays(now, GAPS[step] ?? 1)) })
  for (const word of right) {
    const review = reviews[word]
    if (!review || missed.has(word) || review.due > dayKey(now)) continue
    if (review.step + 1 < GAPS.length) next[word] = inDays(review.step + 1)
    else delete next[word]
  }
  for (const word of missed) next[word] = inDays(0)
  return shorten(next)
}

/** Over the limit, the best known words go first, and then the ones left longest. */
function shorten(reviews: Record<string, Review>): Reviews {
  const all = Object.entries(reviews)
  if (all.length <= MAX_WORDS) return reviews
  return Object.fromEntries(
    all.sort(([, a], [, b]) => a.step - b.step || b.due.localeCompare(a.due)).slice(0, MAX_WORDS),
  )
}

/** The words that are due on a day, such as "2026-01-31". Longest due first. */
export function dueWords(reviews: Reviews, today: string): string[] {
  return Object.entries(reviews)
    .filter(([, { due }]) => due <= today)
    .sort(([, a], [, b]) => a.due.localeCompare(b.due))
    .map(([word]) => word)
}
