import { randomWords } from '../nepali/generate'
import { lessonText } from '../nepali/lessons'
import { tidyJoiners } from '../nepali/normalize'
import { quotes } from '../nepali/quotes'
import { keyStatsStore, practiceWordsStore } from '../storage/practice'
import { earlierSpeeds, findResult, type Result, saveResult, type TypedText } from '../storage/results'
import { configStore, settingsStore } from '../storage/settings'
import { allKept } from '../storage/store'
import { findText, textsStore, updateText } from '../storage/texts'
import { canBeUsual, defaultConfig, findLesson, parseConfig, type TestConfig, type TestSearch } from './config'
import { canRace } from './counting'
import type { MistakeRule, TestState } from './engine'
import { paceSpeed } from './pace'
import { practiseWords, weakKeyWords } from './practice'
import { createQueue } from './queue'
import { currentPart } from './texts'

/** How many words a timed test gets at a time. */
const BATCH = 100

/** One test as it was set up when opened. Nothing that changes elsewhere changes it. */
export type Run = {
  readonly config: TestConfig
  /** It has the words of an earlier test. */
  readonly repeated: boolean
  /** The custom text being typed. */
  readonly text?: TypedText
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
  // Without the result, or the words that older ones no longer have, it's an ordinary test.
  const earlier = search.repeat ? findResult(search.repeat) : undefined
  if (earlier?.words?.some(({ word }) => tidyJoiners(word))) return repeatRun(earlier, earlier.words)

  const config = resolve(search)
  if (config.mode !== 'custom') return createRun(config, wordSource(config))
  const text = findText(config.amount)
  if (!text) return undefined
  const { words, next, number, count } = currentPart(text)
  return createRun({ ...config, amount: text.id }, () => words, {
    text: { name: text.name, number, count },
    moveOn: () => updateText(text.id, { position: next, usedAt: Date.now() }),
  })
}

/** Everything is taken from the result, as its text may have moved on or been deleted since then. */
function repeatRun({ config, text }: Result, typed: { word: string }[]): Run {
  const words = typed.map(({ word }) => word)
  return createRun(config, () => words, { text, repeated: true })
}

function resolve(search: TestSearch): TestConfig {
  const asked = parseConfig(search)
  const nothingMissed = asked?.mode === 'practice' && asked.amount === 'missed' && !practiceWordsStore.get().length
  return asked && !nothingMissed ? asked : usualTest()
}

type Extras = { text?: TypedText; repeated?: boolean; moveOn?: () => boolean }

function createRun(config: TestConfig, words: () => string[], { text, repeated = false, moveOn }: Extras = {}): Run {
  const { mistakes: rule, pace: follow, paceWpm } = settingsStore.get()
  const race = canRace(config, follow)
  const pace = race ? paceSpeed(follow, paceWpm, earlierSpeeds({ config, stopOnError: rule === 'stop' })) : undefined
  return {
    config,
    repeated,
    text,
    rule,
    pace,
    noPaceYet: race && follow !== 'off' && pace === undefined,
    // Words from older results can still have joiners that nobody could type.
    words: () => words().map(tidyJoiners).filter(Boolean),
    // A faster repeat of a timed test runs out of old words, and goes on with new ones.
    moreWords: () => randomWords(BATCH, config),
    finish(test) {
      const { result, textMovesOn, kept } = saveResult(config, test, { repeated, text })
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

function wordSource(config: Exclude<TestConfig, { mode: 'custom' }>): () => string[] {
  switch (config.mode) {
    case 'time':
      return () => randomWords(BATCH, config)
    case 'words':
      return () => randomWords(config.amount, config)
    case 'quote':
      // A quote that hasn't come up since all the others of its length did.
      return () => nextQuote[config.amount]().split(' ')
    case 'lesson':
      return () => lessonText(findLesson(config.amount))
    case 'practice': {
      if (config.amount === 'weak') return () => weakKeyWords(keyStatsStore.get())
      const missed = practiceWordsStore.get()
      return () => practiseWords(missed)
    }
  }
}

/** What to open when nothing is asked for. Custom only works with a text. */
function usualTest(): TestConfig {
  const usual = configStore.get()
  return usual.mode === 'custom' && textsStore.get().length === 0 ? defaultConfig : usual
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
