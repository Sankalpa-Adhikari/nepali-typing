import { limits, type TestConfig, toSearch, usesWords } from './config'
import type { TestState } from './engine'
import type { Pace } from './pace'
import { testSeconds } from './stats'

// The rules for what a finished test counts towards, and which tests compare with each
// other. This only decides; storing it all is up to the caller.

export type NotCounted = 'abandoned' | 'short' | 'practice' | 'lesson' | 'repeat'

/** A timed test without a key press in its last seconds was walked away from. */
const ABANDONED_SECONDS = 5

/** Only this much of a pause counts as daily time: enough to look for a key, but not a break. */
const MAX_PAUSE_SECONDS = 10

/** What to say about a test that isn't counted. It's a warning if you may have expected it to be. */
export const notCountedNotes: Record<NotCounted, { text: string; warning: boolean }> = {
  abandoned: {
    text: `Not saved: you stopped typing for the last ${ABANDONED_SECONDS} seconds.`,
    warning: true,
  },
  short: {
    text: `Not saved: texts under ${limits.words.min} words are too short to measure your speed.`,
    warning: true,
  },
  practice: {
    text: "Practice isn't saved to your history, as its words are picked for you to learn from. It does update your keys.",
    warning: false,
  },
  lesson: { text: "Lessons aren't saved to your history. They do update your keys.", warning: false },
  repeat: {
    text: "Not saved to your history, as you'd already typed these words. It does update your keys.",
    warning: false,
  },
}

type FinishedTest = Pick<TestState, 'words' | 'samples' | 'log' | 'rule' | 'startedAt' | 'endedAt'>

export type Outcome = {
  /** Why it stays out of the history, if it does. */
  notCounted: NotCounted | undefined
  /** Whether it's a personal best if it beats the earlier ones of its kind. */
  canBeBest: boolean
  /** What it adds to the time typed today. */
  dailySeconds: number
  /** Whether a custom text goes on to its next part. */
  textMovesOn: boolean
}

/** Everything that comes of a finished test. */
export function countTest(config: TestConfig, test: FinishedTest, repeated: boolean): Outcome {
  const notCounted = whyNotCounted(config, test, repeated)
  return {
    notCounted,
    canBeBest: !notCounted && kindOf({ config, stopOnError: test.rule === 'stop' }).hasBest,
    // Someone who walked away wasn't typing.
    dailySeconds: notCounted === 'abandoned' ? 0 : secondsTyping(test),
    textMovesOn: config.mode === 'custom' && !repeated,
  }
}

/** How much of the pauses between these times is too long to count. All in ms, starting from 0. */
export const longPauses = (times: number[]): number =>
  times.reduce((sum, at, i) => sum + Math.max(0, at - (times[i - 1] ?? 0) - MAX_PAUSE_SECONDS * 1000), 0)

/** How long a test took, with its long pauses cut short. */
function secondsTyping(test: FinishedTest): number {
  const end = test.endedAt - test.startedAt
  // A key can come after the end of a timed test, when the clock was held up by the computer sleeping.
  const cut = longPauses([...test.log.map((press) => Math.min(press.at, end)), end])
  return cut ? Math.round((testSeconds(test) - cut / 1000) * 100) / 100 : testSeconds(test)
}

/** Whether the time ended the test. A document can be finished before that. */
const ranOut = ({ mode, amount }: TestConfig, test: FinishedTest) =>
  mode === 'time' || (mode === 'document' && test.endedAt - test.startedAt >= amount * 1000)

function whyNotCounted(config: TestConfig, test: FinishedTest, repeated: boolean): NotCounted | undefined {
  if (config.mode === 'practice' || config.mode === 'lesson') return config.mode
  // Before repeats, as an abandoned repeat isn't daily time either.
  if (ranOut(config, test) && test.samples.slice(-ABANDONED_SECONDS).every((s) => s.raw === 0)) return 'abandoned'
  if (repeated) return 'repeat'
  if ((config.mode === 'custom' || config.mode === 'document') && test.words.length < limits.words.min) return 'short'
  return undefined
}

/** What decides a test's kind. A `Result` has it all. */
export type KindSource = { config: TestConfig; stopOnError?: boolean }

/** Tests of the same kind have the same id, and compare with each other. */
export function kindOf({ config, stopOnError = false }: KindSource): { id: string; hasBest: boolean } {
  return {
    id: JSON.stringify([toSearch(config), stopOnError]),
    hasBest: usesWords(config.mode) && !stopOnError,
  }
}

/**
 * Whether a test can be raced at this pace. Lessons are about accuracy. Practice is made of
 * your hardest words, so your usual speed doesn't apply. A document has no caret to race on its page.
 */
export function canRace({ mode }: TestConfig, pace: Pace): boolean {
  if (mode === 'lesson' || mode === 'document') return false
  return mode !== 'practice' || pace === 'custom'
}
