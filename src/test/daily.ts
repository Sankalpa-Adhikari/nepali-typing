import { gameWords } from '../nepali/game-words'
import { randomWords } from '../nepali/generate'
import type { Meanings } from '../nepali/meanings'
import { meaningPassage } from '../nepali/passages'
import { at } from '../util'
import { dateOf } from './days'

// What is the same for everyone on a day, without a server: it's all worked out from the date.

const CHALLENGE_LENGTH = 30

/** Random numbers that are the same each time for the same seed (xmur3 and mulberry32). */
export function seededRandom(seed: string): () => number {
  let state = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 3432918353)
    state = (state << 13) | (state >>> 19)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The words of a day's challenge. `day` is a date such as "2026-01-31". */
export const challengeWords = (day: string): string[] =>
  randomWords(CHALLENGE_LENGTH, { punctuation: false, numbers: false }, seededRandom(`challenge ${day}`))

export type WordOfDay = { word: string; passage: string }

/** Goes through all the words that have a passage before one comes back. */
export function wordOfDay(day: string, meanings: Meanings): WordOfDay | undefined {
  const all = gameWords.flatMap((word) => {
    const passage = meaningPassage(word, meanings)
    return passage ? [{ word, passage }] : []
  })
  if (all.length === 0) return undefined
  const random = seededRandom('words of the day')
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[all[i], all[j]] = [at(all, j), at(all, i)]
  }
  const date = dateOf(day)
  // In UTC, so that a day of 23 hours isn't lost.
  const number = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
  return at(all, number % all.length)
}
