import { keyCount, type TestState, toWpm } from './engine'
import { at } from '../util'

/** How one word of a test went. */
export type ReviewWord = {
  word: string
  /** The text it ended up as. */
  typed: string
  /** Wrong key presses, including ones corrected afterwards. */
  misses: number
  /** 0 if it can't be told. */
  wpm: number
  /** The first wrong press: a space as `expected` means the word was already complete. */
  slip?: { expected: string; typed: string }
}

export function reviewWords({ words, typed, log }: TestState): ReviewWord[] {
  const review = typed.map((text, i) => ({ word: words[i], typed: text, misses: 0, wpm: 0 }) as ReviewWord)
  const ms = review.map(() => 0)
  const spaces = review.map(() => 0)
  log.forEach((press, i) => {
    const entry = at(review, press.word)
    if (i > 0) ms[press.word] = at(ms, press.word) + press.at - at(log, i - 1).at
    if (press.typed === ' ') spaces[press.word] = 1
    if (press.typed === press.expected) return
    entry.misses++
    entry.slip ??= { expected: press.expected, typed: press.typed }
  })
  review.forEach((entry, i) => {
    // The test starts with the first key, so that key took no time.
    const keys = keyCount(entry.typed) + at(spaces, i) - (i === 0 ? 1 : 0)
    entry.wpm = Math.round(toWpm(keys, at(ms, i)))
  })
  // When time runs out between two words, the last one wasn't started.
  return review.filter((entry) => entry.typed !== '' || entry.misses > 0)
}

/** A word to practise; a higher weight makes it come up more often. */
export type PracticeWord = { word: string; weight: number }

const MAX_MISSED = 20
const MAX_SLOW = 10
/** With fewer words than this, "the slowest" means little. */
const MIN_FOR_SLOW = 10

/** The words that went wrong, most mistakes first, and the slowest fifth of the others. */
export function wordsToPractise(review: ReviewWord[]): { missed: PracticeWord[]; slow: PracticeWord[] } {
  const misses = new Map<string, number>()
  for (const { word, misses: n } of review) if (n > 0) misses.set(word, (misses.get(word) ?? 0) + n)
  const missed = [...misses]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_MISSED)
    .map(([word, n]) => ({ word, weight: 2 + Math.min(n, 2) }))

  const speeds = new Map<string, number>()
  // Very short words are mostly the pause before them, so their speed isn't telling.
  for (const { word, wpm } of review)
    if (!misses.has(word) && wpm > 0 && keyCount(word) > 2)
      speeds.set(word, Math.min(wpm, speeds.get(word) ?? Infinity))
  const slow =
    review.length < MIN_FOR_SLOW
      ? []
      : [...speeds]
          .sort((a, b) => a[1] - b[1])
          .slice(0, Math.min(MAX_SLOW, Math.round(speeds.size * 0.2)))
          .map(([word]) => ({ word, weight: 2 }))
  return { missed, slow }
}
