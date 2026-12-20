import { randomWords } from '../nepali/generate'
import { words } from '../nepali/words'
import { type KeyStats, weakness } from './keys'
import type { PracticeWord } from './review'
import { at } from '../util'

const PLAIN = { punctuation: false, numbers: false }
const MIN_LENGTH = 20
const WEAK_LENGTH = 25
/** Each word is the weakest of this many random ones. More would keep repeating the same few. */
const CANDIDATES = 20

/** A test from the given words, each as often as its weight, filled up with ordinary words if that's too few. */
export function practiseWords(list: PracticeWord[], random: () => number = Math.random): string[] {
  const left = new Map(list.map(({ word, weight }) => [word, weight]))
  const total = [...left.values()].reduce((a, b) => a + b, 0)
  for (const word of randomWords(Math.max(0, MIN_LENGTH - total), PLAIN, random))
    left.set(word, (left.get(word) ?? 0) + 1)
  return spread(left, random)
}

/** Random order, but without the same word twice in a row unless nothing else is left. */
function spread(left: Map<string, number>, random: () => number): string[] {
  const result: string[] = []
  let remaining = [...left.values()].reduce((a, b) => a + b, 0)
  while (remaining > 0) {
    const last = result[result.length - 1]
    const options = [...left].filter(([word, n]) => n > 0 && word !== last)
    // A word that makes up half of what's left has to go now, or it will pile up at the end.
    const urgent = options.find(([, n]) => n * 2 > remaining)
    const [word] = urgent ?? options[Math.floor(random() * options.length)] ?? [last]
    if (word === undefined) break // only if there was nothing to spread
    result.push(word)
    left.set(word, (left.get(word) ?? 0) - 1)
    remaining--
  }
  return result
}

/** Words rich in the characters that are typed slowly or wrongly. */
export function weakKeyWords(stats: KeyStats, random: () => number = Math.random): string[] {
  const score = (word: string) => {
    const known = [...new Set(word)].flatMap((char) => (stats[char] ? [weakness(stats[char])] : []))
    return known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0
  }
  const result: string[] = []
  while (result.length < WEAK_LENGTH) {
    const options = Array.from({ length: CANDIDATES }, () => at(words, Math.floor(random() * words.length)))
    const best = options
      .filter((word) => word !== result[result.length - 1])
      .reduce<string | undefined>((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined)
    if (best) result.push(best)
  }
  return result
}
