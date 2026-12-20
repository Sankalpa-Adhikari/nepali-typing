import { quotes, type QuoteLength } from '../nepali/quotes'
import { type Lesson, lessons } from '../nepali/lessons'
import { type WordLevel, wordLevels } from '../nepali/words'
import { createQueue } from './queue'
import { at } from '../util'

export const modes = ['time', 'words', 'quote', 'custom'] as const
/** The last two aren't chosen in the config bar, but started from their own pages. */
export type Mode = (typeof modes)[number] | 'practice' | 'lesson'

export const practiceKinds = ['missed', 'weak'] as const
export type PracticeKind = (typeof practiceKinds)[number]

export const amounts = {
  time: [15, 30, 60, 120],
  words: [10, 25, 50, 100],
  quote: ['short', 'medium', 'long'] satisfies QuoteLength[],
} as const

/** What can be entered instead of one of the amounts above. */
export const limits = {
  time: { min: 15, max: 3600 },
  words: { min: 10, max: 1000 },
} as const

const inLimits = (mode: keyof typeof limits, amount: unknown): amount is number =>
  Number.isInteger(amount) && (amount as number) >= limits[mode].min && (amount as number) <= limits[mode].max

/** What time and words tests are made of. */
type Content = { punctuation: boolean; numbers: boolean; level: WordLevel }

export type TestConfig = Content &
  (
    | { mode: 'time'; amount: number }
    | { mode: 'words'; amount: number }
    | { mode: 'quote'; amount: QuoteLength }
    /** The amount is the text's id; null is the text used last. */
    | { mode: 'custom'; amount: string | null }
    | { mode: 'practice'; amount: PracticeKind }
    /** The amount is the lesson's id. */
    | { mode: 'lesson'; amount: string }
  )

/** The config as URL search params. Everything is optional: a bare "/" means "same as last time". */
export type TestSearch = {
  mode?: Mode
  amount?: number | string
  punctuation?: true
  numbers?: true
  level?: WordLevel
  /** The id of a result whose words to type again. */
  repeat?: string
}

export const defaultConfig: TestConfig = {
  mode: 'time',
  amount: 30,
  punctuation: false,
  numbers: false,
  level: 'common',
}

/** Builds a valid config for a mode, falling back to its usual amount if the given one isn't allowed. */
export function makeConfig(
  mode: Mode,
  amount: unknown,
  content: Omit<Content, 'level'> & { level?: unknown },
): TestConfig {
  const { punctuation, numbers } = content
  const rest = { punctuation, numbers, level: wordLevels.find((l) => l === content.level) ?? 'common' }
  switch (mode) {
    case 'time':
      return { ...rest, mode, amount: inLimits(mode, amount) ? amount : 30 }
    case 'words':
      return { ...rest, mode, amount: inLimits(mode, amount) ? amount : 25 }
    case 'quote':
      return { ...rest, mode, amount: amounts.quote.find((a) => a === amount) ?? 'medium' }
    case 'custom':
      return { ...rest, mode, amount: typeof amount === 'string' && amount ? amount : null }
    case 'practice':
      return { ...rest, mode, amount: practiceKinds.find((a) => a === amount) ?? 'weak' }
    case 'lesson':
      return { ...rest, mode, amount: findLesson(amount).id }
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** Reads a config from anything: a URL, or what an older version saved. */
export function parseConfig(raw: unknown): TestConfig | undefined {
  if (!isRecord(raw)) return undefined
  const mode = ([...modes, 'practice', 'lesson'] as const).find((m) => m === raw.mode)
  return (
    mode &&
    makeConfig(mode, raw.amount, {
      punctuation: raw.punctuation === true,
      numbers: raw.numbers === true,
      level: raw.level,
    })
  )
}

export function toSearch({ mode, amount, punctuation, numbers, level }: TestConfig): TestSearch {
  return {
    mode,
    ...(amount !== null && { amount }),
    ...(usesWords(mode) && punctuation && { punctuation }),
    ...(usesWords(mode) && numbers && { numbers }),
    ...(usesWords(mode) && level !== 'common' && { level }),
  }
}

export function findLesson(id: unknown): Lesson {
  return lessons.find((lesson) => lesson.id === id) ?? at(lessons, 0)
}

export function usesWords(mode: Mode): boolean {
  return mode === 'time' || mode === 'words'
}

/** Tests with the same key are comparable, so they share a personal best. Others have none. */
export function bestKey({ mode, amount, punctuation, numbers, level }: TestConfig): string | undefined {
  return usesWords(mode)
    ? [mode, amount, punctuation && 'p', numbers && 'n', level !== 'common' && level].filter(Boolean).join('-')
    : undefined
}

export function describeConfig({ mode, amount, punctuation, numbers, level }: TestConfig): string {
  const name = {
    time: `${amount} seconds`,
    words: `${amount} words`,
    quote: `${amount} quote`,
    custom: 'custom text',
    practice: amount === 'missed' ? 'practice, missed words' : 'practice, weak keys',
    lesson: `lesson, ${findLesson(amount).title}`,
  }[mode]
  if (!usesWords(mode)) return name
  return [
    name,
    level === 'extended' && 'extended list',
    level === 'hard' && 'hard conjuncts',
    punctuation && 'punctuation',
    numbers && 'numbers',
  ]
    .filter(Boolean)
    .join(', ')
}

const queues = {
  short: createQueue(quotes.short),
  medium: createQueue(quotes.medium),
  long: createQueue(quotes.long),
}

/** A quote that hasn't come up since all the others of its length did. */
export function nextQuote(length: QuoteLength): string {
  return queues[length]()
}
