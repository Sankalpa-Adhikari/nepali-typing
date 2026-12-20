import { bestKey, describeConfig, parseConfig, type TestConfig, toSearch } from '../test/config'
import { addTest, type Day, type Days } from '../test/days'
import type { Sample, TestState } from '../test/engine'
import { updateKeys } from '../test/keys'
import { reviewWords, type ReviewWord } from '../test/review'
import { notCounted, type NotCounted } from '../test/validity'
import { computeStats, type Stats } from '../test/stats'
import type { Part } from '../test/texts'
import { keyStatsStore, recordLesson } from './practice'
import { createStore, isRecord } from './store'
import { at } from '../util'

export type Result = Stats & {
  id: string
  /** When the test ended, in ms since 1970. */
  at: number
  config: TestConfig
  samples: Sample[]
  /** Seconds per sample: 1, or more for a long test. */
  sampleSeconds: number
  /** It beat every earlier test of the same kind. */
  best: boolean
  /** How each word went. Kept for recent results only. */
  words?: ReviewWord[]
  /** Why it was left out of the history. Such a result is never stored. */
  notCounted?: NotCounted
  /** Typed with the rule `stop`, so the score doesn't compare with others. */
  stopOnError?: boolean
  /** Which custom text it was. Its name is kept here, as the text can be renamed or deleted. */
  text?: TypedText
}

export type TypedText = Part & { name: string }

/** Results with the same key are comparable, so they share a personal best. */
export function resultKey({ config, stopOnError }: Pick<Result, 'config' | 'stopOnError'>): string | undefined {
  return stopOnError ? undefined : bestKey(config)
}

export function describeResult({ config, stopOnError, text }: Result): string {
  return describeConfig(config) + (text ? ` “${text.name}”` : '') + (stopOnError ? ', stop on error' : '')
}

const MAX_RESULTS = 1000

/** Room for the words of about a hundred ordinary tests. */
const MAX_WORDS = 5000

const numeric = (value: unknown, keys: string[]) => isRecord(value) && keys.every((key) => Number.isFinite(value[key]))

const isReviewWord = (w: unknown): w is ReviewWord =>
  isRecord(w) &&
  numeric(w, ['misses', 'wpm']) &&
  typeof w.word === 'string' &&
  typeof w.typed === 'string' &&
  (w.slip === undefined ||
    (isRecord(w.slip) && typeof w.slip.expected === 'string' && typeof w.slip.typed === 'string'))

function parseResult(raw: unknown): Result | undefined {
  if (!isRecord(raw) || typeof raw.id !== 'string') return undefined
  const config = parseConfig(raw.config)
  const valid =
    config &&
    numeric(raw, ['at', 'wpm', 'raw', 'accuracy', 'consistency', 'seconds']) &&
    numeric(raw.characters, ['correct', 'incorrect', 'extra', 'missed']) &&
    Array.isArray(raw.samples) &&
    raw.samples.every((s) => numeric(s, ['wpm', 'raw', 'errors']))
  const words = Array.isArray(raw.words) && raw.words.every(isReviewWord) ? raw.words : undefined
  const text =
    numeric(raw.text, ['number', 'count']) && typeof (raw.text as TypedText).name === 'string' ? raw.text : undefined
  return valid
    ? ({
        ...raw,
        config,
        words,
        text,
        best: raw.best === true,
        stopOnError: raw.stopOnError === true || undefined,
        sampleSeconds: Number(raw.sampleSeconds) || 1,
      } as Result)
    : undefined
}

/** Oldest first. */
export const resultsStore = createStore<Result[]>('results', (raw) =>
  Array.isArray(raw) ? raw.map(parseResult).filter((r) => r !== undefined) : [],
)

export function daysFromResults(results: Result[]): Days {
  return results.reduce<Days>((days, r) => addTest(days, new Date(r.at), r.seconds), {})
}

/**
 * Time typed per day. Kept apart from the results, because those leave out lessons and
 * practice, and the oldest are dropped. Without a record yet, it starts from the results.
 */
export const daysStore = createStore<Days>('days', (raw) =>
  isRecord(raw)
    ? Object.fromEntries(
        Object.entries(raw).filter(
          (entry): entry is [string, Day] =>
            /^\d{4}-\d\d-\d\d$/.test(entry[0]) && numeric(entry[1], ['seconds', 'tests']),
        ),
      )
    : daysFromResults(resultsStore.get()),
)

/** The fastest result for each kind of test, keyed by `resultKey`. */
export function personalBests(results: Result[]): Map<string, Result> {
  const bests = new Map<string, Result>()
  for (const result of results) {
    const key = resultKey(result)
    if (key && result.wpm > (bests.get(key)?.wpm ?? 0)) bests.set(key, result)
  }
  return bests
}

/** The speeds of earlier tests just like this one, oldest first. Unlike bests, this covers quotes and custom texts too. */
export function earlierSpeeds(config: TestConfig): number[] {
  const kind = JSON.stringify(toSearch(config))
  return resultsStore
    .get()
    .filter((r) => !r.stopOnError && JSON.stringify(toSearch(r.config)) === kind)
    .map((r) => r.wpm)
}

/** Drops the oldest results over the limit, but never a personal best. */
export function trim(results: Result[], max = MAX_RESULTS): Result[] {
  let excess = results.length - max
  if (excess <= 0) return results
  const keep = new Set([...personalBests(results).values()].map((r) => r.id))
  return results.filter((r) => keep.has(r.id) || excess-- <= 0)
}

/** Drops the word lists of older results, which would fill the storage. */
export function dropOldWords(results: Result[], max = MAX_WORDS): Result[] {
  let room = max
  return results
    .toReversed()
    .map((result) => {
      room -= result.words?.length ?? 0
      return room >= 0 || !result.words ? result : { ...result, words: undefined }
    })
    .toReversed()
}

/** Marks each result that beat every earlier one of its kind. Expects oldest first. */
function markBests(results: Result[]): Result[] {
  const fastest = new Map<string, number>()
  return results.map((result) => {
    const key = resultKey(result)
    const best = key !== undefined && result.wpm > (fastest.get(key) ?? 0)
    if (best) fastest.set(key, result.wpm)
    return { ...result, best }
  })
}

/** Both lists together, without duplicates, oldest first. */
export function mergeResults(a: Result[], b: Result[]): Result[] {
  const byId = new Map([...a, ...b].map((r) => [r.id, r]))
  return dropOldWords(trim(markBests([...byId.values()].sort((x, y) => x.at - y.at))))
}

const MAX_SAMPLES = 120

/** Joins neighbouring samples of a long test, so that it doesn't fill the storage. */
export function condense(samples: Sample[]): { samples: Sample[]; sampleSeconds: number } {
  const size = Math.max(1, Math.ceil(samples.length / MAX_SAMPLES))
  const groups = Array.from({ length: Math.ceil(samples.length / size) }, (_, i) =>
    samples.slice(i * size, (i + 1) * size),
  )
  return {
    sampleSeconds: size,
    samples: groups.map((group) => ({
      wpm: Math.round(at(group, group.length - 1).wpm),
      raw: Math.round(group.reduce((sum, s) => sum + s.raw, 0) / group.length),
      errors: group.reduce((sum, s) => sum + s.errors, 0),
    })),
  }
}

let lastNotCounted: Result | undefined

/** Finds a result, including the latest one that didn't count, until the page is reloaded. */
export function findResult(id: string): Result | undefined {
  return lastNotCounted?.id === id ? lastNotCounted : resultsStore.get().find((r) => r.id === id)
}

/** Learns from a finished test, and adds it to the history unless it doesn't count. */
export function saveResult(
  config: TestConfig,
  test: TestState,
  { repeated = false, text }: { repeated?: boolean; text?: TypedText } = {},
): Result {
  keyStatsStore.set(updateKeys(keyStatsStore.get(), test.log))
  const stats = computeStats(test)
  if (config.mode === 'lesson') recordLesson(config.amount, stats.accuracy, stats.wpm)
  const earlier = resultsStore.get()
  const stopOnError = test.rule === 'stop' || undefined
  const key = resultKey({ config, stopOnError })
  const reason = notCounted(config, test.samples, test.words.length, repeated)
  // Someone who walked away wasn't typing.
  if (reason !== 'idle') daysStore.set(addTest(daysStore.get(), new Date(), stats.seconds))
  const result: Result = {
    ...stats,
    ...condense(test.samples),
    words: reviewWords(test),
    id: crypto.getRandomValues(new Uint32Array(2)).reduce((id, n) => id + n.toString(36), ''),
    at: Date.now(),
    config,
    stopOnError,
    text,
    best: !reason && key !== undefined && stats.wpm > (personalBests(earlier).get(key)?.wpm ?? 0),
  }
  if (reason) return (lastNotCounted = { ...result, notCounted: reason })
  resultsStore.set(dropOldWords(trim([...earlier, result])))
  return result
}
