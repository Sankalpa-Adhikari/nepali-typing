import { keyCount, netWpm, toWpm, type TestState } from './engine'
import { at } from '../util'

export type Characters = { correct: number; incorrect: number; extra: number; missed: number }

export type Stats = {
  wpm: number
  raw: number
  /** Percent of key presses that were right, including ones fixed later. */
  accuracy: number
  /** 0-100: how steady the speed was from second to second. */
  consistency: number
  seconds: number
  characters: Characters
}

const round = (n: number) => Math.round(n * 100) / 100

/** How long a finished test took. */
export const testSeconds = ({ startedAt, endedAt }: Pick<TestState, 'startedAt' | 'endedAt'>) =>
  round((endedAt - startedAt) / 1000)

/**
 * Accuracy as a whole percent, rounded down: nearly passing a lesson must not look like
 * passing it, nor 100% hide a mistake.
 */
export const shownAccuracy = (accuracy: number) => Math.floor(round(accuracy))

export function computeStats(state: TestState): Stats {
  const ms = state.endedAt - state.startedAt
  const total = state.presses.correct + state.presses.wrong
  return {
    wpm: round(netWpm(state, state.endedAt)),
    raw: round(toWpm(total, ms)),
    accuracy: total ? round((state.presses.correct / total) * 100) : 0,
    consistency: round(consistency(state.samples.map((s) => s.raw))),
    seconds: testSeconds(state),
    characters: countCharacters(state),
  }
}

/** Maps the coefficient of variation onto 0-100 with the curve MonkeyType uses. */
export function consistency(speeds: number[]): number {
  if (speeds.length === 0) return 100
  const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length
  if (mean === 0) return 0
  const cov = Math.sqrt(speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length) / mean
  return 100 * (1 - Math.tanh(cov + cov ** 3 / 3 + cov ** 5 / 5))
}

/** Compares the final text with the target, word by word. */
export function countCharacters({ words, typed }: TestState): Characters {
  const count: Characters = { correct: 0, incorrect: 0, extra: 0, missed: 0 }
  typed.forEach((text, i) => {
    const word = at(words, i)
    for (let c = 0; c < Math.min(text.length, word.length); c++) {
      if (text[c] !== word[c]) count.incorrect++
      else count.correct += keyCount(at(word, c))
    }
    count.extra += Math.max(0, text.length - word.length)
    // The word being typed when time ran out isn't missing anything yet.
    if (i < typed.length - 1) count.missed += keyCount(word.slice(text.length))
  })
  return count
}
