import { beforeAll, describe, expect, it } from 'vitest'
import { untypeable } from '../nepali/layout'
import { loadMeanings, type Meanings } from '../nepali/meanings'
import { meaningPassages } from '../nepali/passages'
import { challengeWords, seededRandom, wordOfDay } from './daily'
import { addDays, dayKey } from './days'

let meanings: Meanings
beforeAll(async () => {
  meanings = await loadMeanings()
})

it('makes the same random numbers from the same seed, spread evenly', () => {
  const [a, b, c] = [seededRandom('x'), seededRandom('x'), seededRandom('y')]
  const numbers = Array.from({ length: 1000 }, a)
  expect(Array.from({ length: 1000 }, b)).toEqual(numbers)
  expect(Array.from({ length: 1000 }, c)).not.toEqual(numbers)
  expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true)
  expect(numbers.reduce((sum, n) => sum + n, 0) / 1000).toBeCloseTo(0.5, 1)
})

it('has the same challenge all day, and another one the next', () => {
  expect(challengeWords('2026-01-31')).toHaveLength(30)
  expect(challengeWords('2026-01-31')).toEqual(challengeWords('2026-01-31'))
  expect(challengeWords('2026-01-31')).not.toEqual(challengeWords('2026-02-01'))
})

describe('the word of the day', () => {
  it('is another one every day for months', () => {
    const start = new Date(2026, 0, 1)
    const words = Array.from({ length: 200 }, (_, i) => wordOfDay(dayKey(addDays(start, i)), meanings)?.word)
    expect(new Set(words).size).toBe(200)
  })

  it('comes with a passage that starts with it', () => {
    const { word, passage } = wordOfDay('2026-01-31', meanings)!
    expect(passage.startsWith(`${word} - `)).toBe(true)
  })
})

it('has many meanings to type, and a key for all of it', () => {
  const passages = meaningPassages(meanings)
  expect(passages.length).toBeGreaterThan(1000)
  expect(untypeable(passages.join(' '))).toEqual([])
  expect(passages.filter((passage) => /…|\s\s/.test(passage))).toEqual([])
})
