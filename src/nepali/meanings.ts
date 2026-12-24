import { useEffect, useState } from 'react'
import { bareWord } from './normalize'

// What words mean, from the Nepali Brihat Sabdakosh; see scripts/dictionary.py. The files are
// large, so they're only fetched when something needs them.

/** The senses of each word, the main one first. A single sense can still be one of several in life. */
export type Meanings = Readonly<Record<string, readonly string[]>>
/** Expressions such as गाँठो फुक्नु, each with its meaning. */
export type Phrases = Readonly<Record<string, string>>

/** Fetches once, but tries again if that failed. */
function once<T>(fetchText: () => Promise<{ default: string }>): {
  load: () => Promise<T>
  loaded: () => T | undefined
} {
  let promise: Promise<T> | undefined
  let value: T | undefined
  const load = async () => {
    try {
      return (value = JSON.parse((await fetchText()).default) as T)
    } catch (error) {
      promise = undefined
      throw error
    }
  }
  return { load: () => (promise ??= load()), loaded: () => value }
}

// As text, because TypeScript would otherwise work out a type for every word.
export const { load: loadMeanings, loaded: loadedMeanings } = once<Meanings>(() => import('./meanings.json?raw'))
export const { load: loadPhrases, loaded: loadedPhrases } = once<Phrases>(() => import('./phrases.json?raw'))

/** The data once it's there, if it's wanted. `failed` when it couldn't be fetched. */
function useLoaded<T>(load: () => Promise<T>, loaded: () => T | undefined, wanted: boolean) {
  const [state, setState] = useState<{ data?: T; failed: boolean }>({ data: loaded(), failed: false })
  useEffect(() => {
    if (!wanted) return
    let gone = false
    load().then(
      (data) => gone || setState({ data, failed: false }),
      () => gone || setState({ failed: true }),
    )
    return () => {
      gone = true
    }
  }, [load, wanted])
  return state
}

export function useMeanings(wanted = true): { meanings?: Meanings; failed: boolean } {
  const { data, failed } = useLoaded(loadMeanings, loadedMeanings, wanted)
  return { meanings: data, failed }
}
export const usePhrases = (wanted = true): Phrases | undefined => useLoaded(loadPhrases, loadedPhrases, wanted).data

/** The phrases that a list of words has in it, each once, with what they mean. */
export function findPhrases(phrases: Phrases, text: readonly string[]): { phrase: string; meaning: string }[] {
  const words = text.map(bareWord)
  const found = new Map<string, string>()
  for (let i = 0; i < words.length; i++) {
    for (let length = 4; length >= 2; length--) {
      const phrase = words.slice(i, i + length).join(' ')
      const meaning = Object.hasOwn(phrases, phrase) ? phrases[phrase] : undefined
      if (meaning === undefined || i + length > words.length) continue
      found.set(phrase, meaning)
      i += length - 1
      break
    }
  }
  return [...found].map(([phrase, meaning]) => ({ phrase, meaning }))
}

/** Longest first, as हरूको also ends in को. */
const endings = ['हरूलाई', 'हरूको', 'हरूले', 'हरूमा', 'हरू', 'देखि', 'सम्म', 'बाट', 'लाई', 'सँग', 'को', 'का', 'की', 'ले', 'मा']
/** Of verbs, which the dictionary lists with नु. Longest first, so that जान्छ leads to जानु and not जान्नु. */
const verbEndings = '\u200dयौँ \u200dयो न्छन् न्छु न्छ ँछन् ँछु ँछ ्यौँ छन् यौँ छु ेको ेका ेकी एको एका एकी ेर एर दै छ यो े ए'.split(' ')

function* verbs(word: string) {
  for (const ending of verbEndings) {
    const root = word.slice(0, -ending.length)
    if (root === '' || !word.endsWith(ending)) continue
    yield `${root}नु`
    if (!root.endsWith('्')) yield* [`${root}्नु`, `${root}उनु`]
  }
}

const has = (meanings: Meanings, word: string) => Object.hasOwn(meanings, word)

/**
 * Looks a word up as it stands in a text: with punctuation, a case ending or the ending of a
 * verb. `entry` is the word it was found under.
 */
export function findMeaning(
  meanings: Meanings,
  text: string,
): { entry: string; senses: readonly string[] } | undefined {
  const word = bareWord(text)
  const ending = endings.find((e) => word.endsWith(e) && word.length > e.length + 1)
  const stem = ending && word.slice(0, -ending.length)
  // घर for घरको, and केटो for केटाले.
  const nouns = stem ? [stem, stem.replace(/ा$/, 'ो')] : []
  // गरेको is from गर्नु, though गरे is a word as well.
  const isParticiple = /[ेए]क[ोाी]$/.test(word)
  const candidates = [word, ...(isParticiple ? [...verbs(word), ...nouns] : [...nouns, ...verbs(word)])]
  const entry = candidates.find((candidate) => has(meanings, candidate))
  return entry === undefined ? undefined : { entry, senses: meanings[entry] ?? [] }
}
