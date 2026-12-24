import { untypeable } from './layout'
import type { Meanings } from './meanings'
import { normalizeNepali } from './normalize'

const LENGTH = { min: 60, max: 130 }

/** A word and what it means, to type. Undefined if it's short, was cut off, or has characters without a key. */
export function meaningPassage(word: string, meanings: Meanings): string | undefined {
  const sense = meanings[word]?.[0]
  if (!sense || sense.length < LENGTH.min || sense.length > LENGTH.max || sense.endsWith('…')) return undefined
  const { text } = normalizeNepali(`${word} - ${sense}`)
  return untypeable(text).length === 0 ? text : undefined
}

export const meaningPassages = (meanings: Meanings): string[] =>
  Object.keys(meanings).flatMap((word) => meaningPassage(word, meanings) ?? [])
