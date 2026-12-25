import { isJoiner, strokeForChar } from '../nepali/layout'
import type { Press } from './engine'

/** How well one character is typed. The numbers are averages that favor recent presses. */
export type KeyStat = {
  /** Presses seen, up to MEMORY. */
  count: number
  /** Share of presses that were wrong, 0-1. */
  miss: number
  /** Time to find the key, in ms; 0 until it's known. */
  ms: number
  /** What was pressed instead, as shares of all presses. */
  instead: Record<string, number>
}

export type KeyStats = Record<string, KeyStat>

/** Roughly how many of a character's latest presses its numbers reflect. */
const MEMORY = 50
/** A longer gap is a break, not a slow key. */
const MAX_GAP = 3000
/** Below this many presses, a character isn't judged. */
const MIN_PRESSES = 5

/**
 * Takes a test's presses into account. Only presses made while the word was still right
 * count: after one mistake the rest of a word is often out of step, which says nothing
 * about those keys.
 */
export function updateKeys(stats: KeyStats, presses: Press[]): KeyStats {
  const result = { ...stats }
  presses.forEach(({ at, expected, typed, onTrack }, i) => {
    if (!onTrack || expected === ' ' || typed === ' ' || isJoiner(typed)) return
    const old = result[expected] ?? { count: 0, miss: 0, ms: 0, instead: {} }
    const count = Math.min(MEMORY, old.count + 1)
    const blend = (average: number, value: number) => average + (value - average) / count

    const wrong = typed !== expected
    const instead: Record<string, number> = {}
    for (const char of new Set([...Object.keys(old.instead), ...(wrong ? [typed] : [])])) {
      const share = blend(old.instead[char] ?? 0, char === typed ? 1 : 0)
      if (share >= 0.01) instead[char] = round(share)
    }

    // After a mistake, the gap includes noticing and deleting it.
    const before = presses[i - 1]
    const gap = before && before.typed === before.expected ? at - before.at : undefined
    const timed = !wrong && gap !== undefined && gap <= MAX_GAP
    const ms = !timed ? old.ms : old.ms === 0 ? gap : blend(old.ms, gap)

    result[expected] = { count, miss: round(blend(old.miss, wrong ? 1 : 0)), ms: Math.round(ms), instead }
  })
  return result
}

/** Short to store, but precise enough that small shares keep fading. */
const round = (n: number) => Math.round(n * 1e6) / 1e6

/** Higher is weaker. A mistake weighs as much as five slow seconds, as in MonkeyType. */
export function weakness({ ms, miss }: KeyStat): number {
  return ms + miss * 5000
}

/** Characters typed often enough to judge, weakest first. */
export function rankKeys(stats: KeyStats): { char: string; stat: KeyStat }[] {
  return Object.entries(stats)
    .filter(([, stat]) => stat.count >= MIN_PRESSES)
    .map(([char, stat]) => ({ char, stat }))
    .sort((a, b) => weakness(b.stat) - weakness(a.stat))
}

/** The few characters worth pointing out: often wrong, or much slower than your usual. */
export function weakKeys(stats: KeyStats, max = 5): string[] {
  const ranked = rankKeys(stats)
  const times = ranked.map(({ stat }) => stat.ms).sort((a, b) => a - b)
  const usual = times[Math.floor(times.length / 2)] ?? 0
  return ranked
    .filter(({ stat }) => stat.miss >= 0.05 || stat.ms > usual * 1.5)
    .slice(0, max)
    .map(({ char }) => char)
}

/** The character most often pressed by mistake, and whether only Shift was wrong. */
export function usualSlip(char: string, stat: KeyStat): { typed: string; shiftOnly: boolean } | undefined {
  const [typed] = Object.entries(stat.instead).sort((a, b) => b[1] - a[1])[0] ?? []
  if (typed === undefined) return undefined
  const right = strokeForChar(char)
  const wrong = strokeForChar(typed)
  const shiftOnly =
    right !== undefined && right.key === wrong?.key && right.ctrl === wrong.ctrl && right.alt === wrong.alt
  return { typed, shiftOnly }
}
