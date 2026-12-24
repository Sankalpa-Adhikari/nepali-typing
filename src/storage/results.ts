import { describeConfig, parseConfig, type TestConfig } from '../test/config'
import { countTest, kindOf, type KindSource, type NotCounted } from '../test/counting'
import { addTest, type Day, dayKey, type Days } from '../test/days'
import type { Sample, TestState } from '../test/engine'
import { updateKeys } from '../test/keys'
import { starsOf } from '../test/lesson-progress'
import { reviewWords, type ReviewWord } from '../test/review'
import { updateReviews } from '../test/schedule'
import { words as wordList } from '../nepali/words'
import { type Reward, rewardFor, typingXp } from '../test/rewards'
import { computeStats, type Stats } from '../test/stats'
import type { Part } from '../test/texts'
import { keyStatsStore, lessonsStore, recordLesson, reviewStore } from './practice'
import { markPlan } from './plan'
import { settingsStore } from './settings'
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
  /** What it added to the daily time, if a long pause made that less than `seconds`. */
  dailySeconds?: number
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

const describe = ({ config, stopOnError }: KindSource, textName?: string) =>
  describeConfig(config) + (textName ? ` ${textName}` : '') + (stopOnError ? ', stop on error' : '')

export const describeResult = (result: Result) => describe(result, result.text && `“${result.text.name}”`)

/**
 * The kinds of test among the results, by name. Expects oldest first. A renamed text goes by
 * its latest name, and different texts with the same name are numbered, first typed first.
 */
export function listKinds(results: Result[]): { id: string; name: string }[] {
  const textNames = new Map<string | number | null, string>()
  for (const { config, text } of results) if (text) textNames.set(config.amount, text.name)
  const numbered = new Map<string | number | null, string>()
  const uses = new Map<string, number>()
  for (const [textId, name] of textNames) {
    const use = (uses.get(name) ?? 0) + 1
    uses.set(name, use)
    numbered.set(textId, `“${name}”${use > 1 ? ` (${use})` : ''}`)
  }
  const kinds = new Map<string, string>()
  for (const result of results) kinds.set(kindOf(result).id, describe(result, numbered.get(result.config.amount)))
  const { compare } = new Intl.Collator('en', { numeric: true })
  return [...kinds].map(([id, name]) => ({ id, name })).sort((a, b) => compare(a.name, b.name))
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
        dailySeconds: numeric(raw, ['dailySeconds']) ? raw.dailySeconds : undefined,
        sampleSeconds: Number(raw.sampleSeconds) || 1,
      } as Result)
    : undefined
}

/** Oldest first. */
export const resultsStore = createStore<Result[]>('results', (raw) =>
  Array.isArray(raw) ? raw.map(parseResult).filter((r) => r !== undefined) : [],
)

export function daysFromResults(results: Result[]): Days {
  return results.reduce<Days>((days, r) => {
    const seconds = r.dailySeconds ?? r.seconds
    // Without the bonus, so it's never more than what was really earned.
    return addTest(days, new Date(r.at), { seconds, xp: typingXp(seconds, r.accuracy) })
  }, {})
}

/**
 * Time typed and XP earned per day. Kept apart from the results, because those leave out lessons and
 * practice, and the oldest are dropped. Without a record yet, it starts from the results.
 */
export const daysStore = createStore<Days>('days', (raw) =>
  isRecord(raw)
    ? Object.fromEntries(
        Object.entries(raw as Record<string, Day>)
          .filter(([key, day]) => /^\d{4}-\d\d-\d\d$/.test(key) && numeric(day, ['seconds', 'tests']))
          // A day from before there was XP gets it for its time.
          .map(([key, day]) => [key, numeric(day, ['xp']) ? day : { ...day, xp: typingXp(day.seconds, 100) }]),
      )
    : daysFromResults(resultsStore.get()),
)

/** The fastest result for each kind of test, by the id of the kind. Some kinds have none. */
export function personalBests(results: Result[]): Map<string, Result> {
  const bests = new Map<string, Result>()
  for (const result of results) {
    const { id, hasBest } = kindOf(result)
    if (hasBest && result.wpm > (bests.get(id)?.wpm ?? 0)) bests.set(id, result)
  }
  return bests
}

/** The speeds of earlier tests of the same kind, oldest first. Unlike bests, this covers every kind. */
export function earlierSpeeds(test: KindSource): number[] {
  const { id } = kindOf(test)
  return resultsStore
    .get()
    .filter((r) => kindOf(r).id === id)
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
    const { id, hasBest } = kindOf(result)
    const best = hasBest && result.wpm > (fastest.get(id) ?? 0)
    if (best) fastest.set(id, result.wpm)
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

/** Lessons also have made-up syllables, which aren't worth reviewing. */
const known = new Set(wordList)

let lastNotCounted: Result | undefined

/** Finds a result, including the latest one that didn't count, until the page is reloaded. */
export function findResult(id: string): Result | undefined {
  return lastNotCounted?.id === id ? lastNotCounted : resultsStore.get().find((r) => r.id === id)
}

/** The first try at a day's challenge, by date such as "2026-01-31". */
export const findChallenge = (day: string, results = resultsStore.get()): Result | undefined =>
  results.find((r) => r.config.mode === 'challenge' && dayKey(new Date(r.at)) === day)

let lastReward: { resultId: string; reward: Reward } | undefined

/** What the latest test earned, until the page is reloaded. Older results have none. */
export const findReward = (resultId: string): Reward | undefined =>
  lastReward?.resultId === resultId ? lastReward.reward : undefined

const newId = () => crypto.getRandomValues(new Uint32Array(2)).reduce((id, n) => id + n.toString(36), '')

type Activity = { dailySeconds: number; accuracy: number; lessonStars?: { before: number; now: number } }

/** Adds typing to the day and works out what it earned. False if the browser couldn't keep it. */
function addActivity(id: string, now: Date, { dailySeconds, accuracy, lessonStars }: Activity): boolean {
  const days = daysStore.get()
  const { dailyGoal: goal } = settingsStore.get()
  const reward = rewardFor({ days, now, dailySeconds, accuracy, lessonStars, goal })
  lastReward = reward && { resultId: id, reward }
  return !reward || daysStore.set(addTest(days, now, { seconds: dailySeconds, xp: reward.total }))
}

const learn = (words: ReviewWord[], now: Date) =>
  reviewStore.set(updateReviews(reviewStore.get(), words, now, (word) => known.has(word)))

/**
 * Takes over what comes of a game: time, XP and words to review. It isn't a test, so there is
 * no result, but `findReward` knows what it earned by the id returned.
 */
export function saveGame({ words, ...activity }: Omit<Activity, 'lessonStars'> & { words: ReviewWord[] }): string {
  const id = newId()
  const now = new Date()
  learn(words, now)
  addActivity(id, now, activity)
  return id
}

/**
 * Learns from a finished test, and adds it to the history if it's counted. Says whether a
 * custom text moves on, and whether the browser could keep everything.
 */
export function saveResult(
  config: TestConfig,
  test: TestState,
  { repeated = false, text }: { repeated?: boolean; text?: TypedText } = {},
): { result: Result; textMovesOn: boolean; kept: boolean } {
  const kept = [keyStatsStore.set(updateKeys(keyStatsStore.get(), test.log))]
  const now = new Date()
  const words = reviewWords(test)
  kept.push(learn(words, now))
  const stats = computeStats(test)
  // Before the lesson is recorded, to see which stars are new.
  const lessonStars =
    config.mode === 'lesson' ? { before: starsOf(lessonsStore.get()[config.amount]), now: starsOf(stats) } : undefined
  if (config.mode === 'lesson') kept.push(recordLesson(config.amount, stats.accuracy, stats.wpm))
  const earlier = resultsStore.get()
  const stopOnError = test.rule === 'stop' || undefined
  const { notCounted, canBeBest, dailySeconds, textMovesOn } = countTest(config, test, repeated)
  const id = newId()
  kept.push(addActivity(id, now, { dailySeconds, accuracy: stats.accuracy, lessonStars }))
  kept.push(markPlan(config, stats.accuracy, now))
  const result: Result = {
    ...stats,
    ...condense(test.samples),
    words,
    id,
    at: now.getTime(),
    config,
    stopOnError,
    dailySeconds: dailySeconds < stats.seconds ? dailySeconds : undefined,
    text,
    best: canBeBest && stats.wpm > (personalBests(earlier).get(kindOf({ config, stopOnError }).id)?.wpm ?? 0),
  }
  if (notCounted) {
    lastNotCounted = { ...result, notCounted }
    return { result: lastNotCounted, textMovesOn, kept: kept.every(Boolean) }
  }
  kept.push(resultsStore.set(dropOldWords(trim([...earlier, result]))))
  return { result, textMovesOn, kept: kept.every(Boolean) }
}
