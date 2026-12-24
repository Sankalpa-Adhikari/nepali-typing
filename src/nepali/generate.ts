import { type WordLevel, wordsByLevel } from './words'
import { at } from '../util'

export type Extras = {
  punctuation: boolean
  numbers: boolean
  level?: WordLevel
  /** What to pick from at the level `phrases`. Each is kept together. */
  phrases?: readonly string[]
}

const pick = <T>(list: readonly T[], random: () => number): T => at(list, Math.floor(random() * list.length))

export function toNepaliDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d)))
}

function randomNumber(random: () => number): string {
  const digits = 1 + Math.floor(random() * 4)
  return toNepaliDigits(Math.floor(random() * 9 * 10 ** (digits - 1)) + 10 ** (digits - 1))
}

/** Breaks a run of words into sentences: mostly ।, sometimes a comma, quotes or ? and !. */
function punctuate(list: string[], random: () => number): string[] {
  let untilEnd = 4 + Math.floor(random() * 6)
  return list.map((word, i) => {
    untilEnd--
    if (untilEnd <= 0 || i === list.length - 1) {
      untilEnd = 4 + Math.floor(random() * 6)
      const r = random()
      return word + (r < 0.8 ? '।' : r < 0.92 ? '?' : '!')
    }
    const r = random()
    if (r < 0.1) return `${word},`
    if (r < 0.14) return `"${word}"`
    return word
  })
}

export function randomWords(count: number, extras: Extras, random: () => number = Math.random): string[] {
  const list: string[] = []
  const { level = 'common', phrases } = extras
  const source = level !== 'phrases' ? wordsByLevel[level] : phrases?.length ? phrases : wordsByLevel.common
  while (list.length < count) {
    const next = extras.numbers && random() < 0.1 ? randomNumber(random) : pick(source, random)
    if (next !== list[list.length - 1]) list.push(...next.split(' '))
  }
  // The last phrase may be too long for what was left.
  list.length = count
  return extras.punctuation ? punctuate(list, random) : list
}
