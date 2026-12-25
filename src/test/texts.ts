import { tidyJoiners } from '../nepali/normalize'
import { at } from '../util'

/** How many words a text is typed at a time; 0 is all of it. */
export const partSizes = [50, 100, 200, 0] as const
export type PartSize = (typeof partSizes)[number]

export type CustomText = {
  id: string
  name: string
  text: string
  partSize: PartSize
  /** The word to go on from. */
  position: number
  /** When it was last saved, chosen or typed, in ms since 1970. */
  usedAt: number
}

/** A part as shown: the first is number 1. */
export type Part = { number: number; count: number }

export const MAX_NAME = 60

const toWords = (text: string) => text.trim().split(/\s+/)
export const wordCount = (text: string) => (text.trim() ? toWords(text).length : 0)

const endsSentence = (word: string) => /[।॥?!.]["')]*$/.test(word)

/** A whole text as words, and the number of the word that each paragraph starts with. */
export function toDocument(text: string): { words: string[]; paragraphs: number[] } {
  const words: string[] = []
  const paragraphs: number[] = []
  for (const paragraph of text.trim().split(/\s*\n\s*/)) {
    paragraphs.push(words.length)
    words.push(...toWords(paragraph))
  }
  return { words, paragraphs }
}

/** Where each part starts. Parts end with a sentence if one ends nearby, and there is no tiny last part. */
export function partStarts(words: readonly string[], size: number): number[] {
  const starts = [0]
  if (size === 0) return starts
  const reach = Math.floor(size / 4)
  let start = 0
  while (words.length - start > size * 1.5) {
    const ideal = start + size
    start = ideal
    for (let d = 0; d <= reach; d++) {
      const end = [ideal - d, ideal + d].find((i) => endsSentence(words[i - 1] ?? ''))
      if (end !== undefined) {
        start = end
        break
      }
    }
    starts.push(start)
  }
  return starts
}

/**
 * The part to type next, and the position after it: 0 once the text is finished. With a
 * `limit`, it's exactly that many words from the position on, or what is left of the text.
 */
export function currentPart(
  { text, partSize, position }: CustomText,
  limit?: number,
): Part & { words: string[]; next: number } {
  const words = toWords(text)
  if (limit) {
    const start = position < words.length ? position : 0
    const end = start + limit
    // What was typed in parts of another size counts as if it had been in parts of this one.
    const before = Math.ceil(start / limit)
    return {
      words: words.slice(start, end),
      number: before + 1,
      count: before + Math.ceil((words.length - start) / limit),
      next: end < words.length ? end : 0,
    }
  }
  const starts = partStarts(words, partSize)
  const index = Math.max(
    0,
    starts.findLastIndex((start) => start <= position),
  )
  return {
    words: words.slice(starts[index], starts[index + 1]),
    number: index + 1,
    count: starts.length,
    next: starts[index + 1] ?? 0,
  }
}

/** The position after a text was edited: kept if everything before it is still the same. */
export function positionAfterEdit(old: CustomText, text: string): number {
  const before = toWords(old.text).slice(0, old.position)
  const words = toWords(text)
  return old.position < words.length && before.every((word, i) => word === words[i]) ? old.position : 0
}

/**
 * A text from before joiners were tidied, without those that nobody could type. The place
 * stays at the same word, though its number changes if words of nothing else were before it.
 */
export function tidyText(old: CustomText): CustomText {
  const text = tidyJoiners(old.text)
  if (text === old.text) return old
  const before = toWords(old.text).slice(0, old.position)
  return { ...old, text, position: before.filter((word) => tidyJoiners(word)).length }
}

/** A name for a text without one: its first words. */
export function nameFrom(text: string): string {
  const words = toWords(text)
  let name = at(words, 0).slice(0, MAX_NAME)
  for (const word of words.slice(1, 5)) if (name.length + word.length < 40) name += ` ${word}`
  return name.replace(/[।,.;:!?"']+$/, '') || name
}

/** The text with this id, or else the one used last. */
export function pickText(texts: readonly CustomText[], id: string | null): CustomText | undefined {
  return (
    texts.find((t) => t.id === id) ??
    texts.reduce<CustomText | undefined>((a, b) => (a && a.usedAt >= b.usedAt ? a : b), undefined)
  )
}
