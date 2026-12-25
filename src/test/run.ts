import { randomWords } from '../nepali/generate'
import { loadedMeanings, loadedPhrases, loadMeanings, loadPhrases } from '../nepali/meanings'
import { meaningPassages } from '../nepali/passages'
import { lessonText } from '../nepali/lessons'
import { tidyJoiners } from '../nepali/normalize'
import { quotes } from '../nepali/quotes'
import { keyStatsStore, practiceWordsStore, reviewStore } from '../storage/practice'
import { earlierSpeeds, findChallenge, findResult, type Result, saveResult, type TypedText } from '../storage/results'
import { configStore, settingsStore } from '../storage/settings'
import { allKept } from '../storage/store'
import { findText, textsStore, updateText } from '../storage/texts'
import {
  canBeUsual,
  defaultConfig,
  findLesson,
  parseConfig,
  type TestConfig,
  type TestSearch,
  usesWords,
} from './config'
import { challengeWords, wordOfDay } from './daily'
import { canRace } from './counting'
import { dayKey } from './days'
import type { MistakeRule, TestState } from './engine'
import { paceSpeed } from './pace'
import { practiseWords, weakKeyWords } from './practice'
import { createQueue } from './queue'
import { dueWords, REVIEW_SIZE } from './schedule'
import { currentPart, toDocument } from './texts'

/** How many words a timed test gets at a time. */
const BATCH = 100

/** One test as it was set up when opened. Nothing that changes elsewhere changes it. */
export type Run = {
  readonly config: TestConfig
  /** It has the words of an earlier test. */
  readonly repeated: boolean
  /** Restarting gives other words. If not, repeating is the same thing. */
  readonly newWords: boolean
  /** The custom text being typed. */
  readonly text?: TypedText
  /** Where the paragraphs of a document start, by the number of the word. */
  readonly paragraphs?: readonly number[]
  readonly rule: MistakeRule
  /** The speed to race in WPM, if any. */
  readonly pace: number | undefined
  /** There would be a pace if a test of this kind had been finished before. */
  readonly noPaceYet: boolean
  /** The words to start with. For a restart, ask again: some kinds of test then get new ones. */
  words: () => string[]
  /** Words to go on with, for a timed test. */
  moreWords: () => string[]
  /** Saves everything that comes of the finished test. See `wasKept` for whether the browser had room. */
  finish: (test: TestState) => Result
}

/** Sets up the test that the URL asks for, or else the usual one. Undefined if a text has to be chosen first. */
export function openRun(search: TestSearch): Run | undefined {
  const earlier = toRepeat(search)
  if (earlier) return repeatRun(earlier.result, earlier.words)

  const config = resolve(search)
  if (config.mode === 'challenge') {
    const today = dayKey(new Date())
    const words = challengeWords(today)
    // Only the first try of a day is on words you haven't seen.
    return createRun(config, () => words, { repeated: findChallenge(today) !== undefined })
  }
  if (config.mode === 'document') return documentRun(config)
  if (config.mode !== 'custom') return createRun(config, wordSource(config))
  const text = findText(config.amount)
  if (!text) return undefined
  const { words, next, number, count } = currentPart(text, config.words)
  return createRun({ ...config, amount: text.id }, () => words, {
    text: { name: text.name, number, count },
    moveOn: () => updateText(text.id, { position: next, usedAt: Date.now() }),
  })
}

/** Undefined if its text was deleted: some other text wouldn't be what was asked for. */
function documentRun(config: Extract<TestConfig, { mode: 'document' }>): Run | undefined {
  const text = config.text === null ? undefined : textsStore.get().find((t) => t.id === config.text)
  if (config.text !== null && !text) return undefined
  const whole = toDocument(text?.text ?? ownPassages())
  const words = whole.words.slice(0, config.words)
  return createRun(config, () => words, {
    text: text && { name: text.name, number: 1, count: 1 },
    paragraphs: whole.paragraphs.filter((start) => start < words.length),
  })
}

/** All of the longer passages in a new order, one per paragraph, the longest kind first. */
function ownPassages(): string {
  return [quotes.long, quotes.medium]
    .flatMap((passages) => {
      const next = createQueue(passages)
      return passages.map(() => next())
    })
    .join('\n')
}

/** Fetches what a run needs of the dictionary. Undefined if `openRun` can go ahead. */
export function prepareRun(search: TestSearch): Promise<unknown> | undefined {
  const config = toRepeat(search)?.result.config ?? resolve(search)
  if (usesWords(config.mode) && config.level === 'phrases' && !loadedPhrases()) return loadPhrases()
  const needsMeanings =
    (config.mode === 'quote' && config.amount === 'meaning') ||
    (config.mode === 'practice' && config.amount === 'today')
  return needsMeanings && !loadedMeanings() ? loadMeanings() : undefined
}

/** Without the result, or the words that older ones no longer have, it's an ordinary test. */
function toRepeat(search: TestSearch) {
  const result = search.repeat ? findResult(search.repeat) : undefined
  return result?.words?.some(({ word }) => tidyJoiners(word)) ? { result, words: result.words } : undefined
}

/** Everything is taken from the result, as its text may have moved on or been deleted since then. */
function repeatRun({ config, text }: Result, typed: { word: string }[]): Run {
  const words = typed.map(({ word }) => word)
  return createRun(config, () => words, { text, repeated: true })
}

function resolve(search: TestSearch): TestConfig {
  const asked = parseConfig(search)
  return asked && !isEmpty(asked) ? asked : usualTest()
}

/** Practice for which there is nothing to practise. */
function isEmpty({ mode, amount }: TestConfig): boolean {
  if (mode !== 'practice') return false
  if (amount === 'missed') return practiceWordsStore.get().length === 0
  return amount === 'review' && dueWords(reviewStore.get(), dayKey(new Date())).length === 0
}

/** Always the same words within a run. */
const hasFixedWords = ({ mode, amount }: TestConfig) =>
  mode === 'custom' || mode === 'document' || mode === 'challenge' || (mode === 'practice' && amount === 'today')

type Extras = { text?: TypedText; paragraphs?: readonly number[]; repeated?: boolean; moveOn?: () => boolean }

function createRun(
  config: TestConfig,
  words: () => string[],
  { text, paragraphs, repeated = false, moveOn }: Extras = {},
): Run {
  const { mistakes: rule, pace: follow, paceWpm } = settingsStore.get()
  const race = canRace(config, follow)
  const pace = race ? paceSpeed(follow, paceWpm, earlierSpeeds({ config, stopOnError: rule === 'stop' })) : undefined
  return {
    config,
    repeated,
    newWords: !repeated && !hasFixedWords(config),
    text,
    paragraphs,
    rule,
    pace,
    noPaceYet: race && follow !== 'off' && pace === undefined,
    // Words from older results can still have joiners that nobody could type.
    words: () => words().map(tidyJoiners).filter(Boolean),
    // A faster repeat of a timed test runs out of old words, and goes on with new ones.
    moreWords: () => wordsOf(config, BATCH),
    finish(test) {
      const { result, textMovesOn, kept } = saveResult(config, test, { repeated: repeated || test.repeated, text })
      const moved = textMovesOn && moveOn ? moveOn() : true
      if (allKept()) notKept.clear()
      else if (!kept || !moved) notKept.add(result.id)
      return result
    },
  }
}

const nextQuote = {
  short: createQueue(quotes.short),
  medium: createQueue(quotes.medium),
  long: createQueue(quotes.long),
}

let nextMeaning: (() => string) | undefined
/** Only made once it's needed, and `prepareRun` has fetched the meanings. */
const meaningQueue = () => (nextMeaning ??= createQueue(meaningPassages(loadedMeanings() ?? {})))

const wordsOf = (config: TestConfig, count: number) =>
  randomWords(count, { ...config, phrases: config.level === 'phrases' ? phraseList() : undefined })

let phrases: string[] | undefined
const phraseList = () => (phrases ??= Object.keys(loadedPhrases() ?? {}))

function wordSource(config: Exclude<TestConfig, { mode: 'custom' | 'challenge' | 'document' }>): () => string[] {
  switch (config.mode) {
    case 'time':
      return () => wordsOf(config, BATCH)
    case 'words':
      return () => wordsOf(config, config.amount)
    case 'quote': {
      // A quote that hasn't come up since all the others of its length did.
      const next = config.amount === 'meaning' ? meaningQueue() : nextQuote[config.amount]
      return () => next().split(' ')
    }
    case 'lesson':
      return () => lessonText(findLesson(config.amount))
    case 'practice': {
      if (config.amount === 'weak') return () => weakKeyWords(keyStatsStore.get())
      if (config.amount === 'today') {
        const passage = wordOfDay(dayKey(new Date()), loadedMeanings() ?? {})?.passage ?? ''
        return () => passage.split(' ')
      }
      if (config.amount === 'review') {
        const due = dueWords(reviewStore.get(), dayKey(new Date())).slice(0, REVIEW_SIZE)
        return () => practiseWords(due.map((word) => ({ word, weight: 1 })))
      }
      const missed = practiceWordsStore.get()
      return () => practiseWords(missed)
    }
  }
}

/** What to open when nothing is asked for. Custom only works with a text, and a document's may be gone. */
function usualTest(): TestConfig {
  const usual = configStore.get()
  const texts = textsStore.get()
  if (usual.mode === 'document' && !texts.some((t) => t.id === usual.text)) return { ...usual, text: null }
  return usual.mode === 'custom' && texts.length === 0 ? defaultConfig : usual
}

/** Makes this the usual test, unless it's one that can't be, such as practice or custom without a text. */
export function chooseUsualTest(config: TestConfig) {
  if (!canBeUsual(config) || (config.mode === 'custom' && textsStore.get().length === 0)) return
  configStore.set(config)
}

/** The results that the browser couldn't keep all of when they were finished. */
const notKept = new Set<string>()

/** False if what came of this result is lost when the page closes, because the browser had no room. */
export const wasKept = (resultId: string) => allKept() || !notKept.has(resultId)
