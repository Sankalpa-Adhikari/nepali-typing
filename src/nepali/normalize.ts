import { toNepaliDigits } from './generate'
import { ZWJ } from './layout'

type Rule = {
  find: RegExp
  replace: string | ((match: string) => string)
  /** Says the replacement in words, as many of these pairs look alike. */ label: string
}

// Characters that websites and word processors put in Nepali text but the Romanized
// layout has no key for, with the typeable equivalent.
const rules: Rule[] = [
  { find: /[“”„‟«»]/g, replace: '"', label: 'curly quotes become straight' },
  { find: /[‘’‚‛]/g, replace: "'", label: 'curly quotes become straight' },
  { find: /[‐‑‒–—―−]/g, replace: '-', label: 'long dashes become hyphens' },
  { find: /…/g, replace: '...', label: 'the … character becomes three dots' },
  // A vertical bar is a common stand-in for the danda.
  { find: /\|/g, replace: '।', label: '| becomes ।' },
  { find: /[0-9]+/g, replace: toNepaliDigits, label: '0-9 become ०-९' },
  // The other way to store the र of गर्‍यो. Both look the same on screen.
  { find: /\u0931\u094d\u200d?/g, replace: `र्${ZWJ}`, label: `the र in words like गर्${ZWJ}यो is stored the usual way` },
  { find: /\u0931/g, replace: 'र', label: 'ऱ becomes र' },
]

/** Zero-width spaces, direction marks and soft hyphens: invisible leftovers of copying. */
const invisible = /[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060\ufeff]/g

/**
 * Drops the joiners that nobody could type right. At the end of a word they can't be seen,
 * so the space after it would count as wrong; and one does the work of several in a row.
 */
export const tidyJoiners = (text: string) =>
  text.replace(/[\u200c\u200d]+(?=\s|$)/g, '').replace(/([\u200c\u200d])[\u200c\u200d]+/g, '$1')

/** Makes pasted text typeable where that doesn't change what it says, and lists what was replaced. */
export function normalizeNepali(text: string): { text: string; changes: string[] } {
  const changes = new Set<string>()
  let result = text.normalize('NFC').replace(invisible, '')
  for (const { find, replace, label } of rules) {
    const next = result.replace(find, replace as string)
    if (next !== result) changes.add(label)
    result = next
  }
  return { text: tidyJoiners(result), changes: [...changes] }
}

/** A word without the punctuation around it, as it would be in a word list. */
export const bareWord = (text: string) =>
  text.replace(/^[^\u0900-\u0963\u0971-\u097f]+|[^\u0900-\u0963\u0971-\u097f\u200c\u200d]+$/g, '')
