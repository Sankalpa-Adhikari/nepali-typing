import { isJoiner } from '../nepali/layout'
import { keyCount } from './engine'
import { at } from '../util'

/** What the second caret follows. */
export const paces = ['off', 'best', 'average', 'custom'] as const
export type Pace = (typeof paces)[number]

export const paceLimits = { min: 5, max: 300 }

export const isPaceWpm = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= paceLimits.min && (n as number) <= paceLimits.max

/** An average follows your current form, so it only looks at this many of the latest tests. */
const AVERAGE_OF = 10

/** The speed to race, given the speeds of earlier tests of the same kind, oldest first. */
export function paceSpeed(pace: Pace, custom: number, earlier: readonly number[]): number | undefined {
  if (pace === 'off') return undefined
  if (pace === 'custom') return custom
  const speeds = pace === 'best' ? [Math.max(...earlier)] : earlier.slice(-AVERAGE_OF)
  const wpm = speeds.reduce((a, b) => a + b, 0) / speeds.length
  // No earlier tests give NaN or -Infinity.
  return wpm > 0 ? wpm : undefined
}

/** How long one key press takes at a speed; five make a "word", as for WPM. */
export const msPerKey = (wpm: number) => 60_000 / (wpm * 5)

/** Where you are after a number of right key presses: which word, and how many of its characters. */
export function positionAfter(words: readonly string[], keys: number): { word: number; chars: number } {
  let left = keys
  for (const [word, text] of words.entries()) {
    const length = keyCount(text)
    if (left <= length) {
      let chars = 0
      for (; left > 0; chars++) if (!isJoiner(text[chars])) left--
      return { word, chars }
    }
    left -= length + 1 // and the space
  }
  return { word: words.length - 1, chars: at(words, words.length - 1).length }
}
