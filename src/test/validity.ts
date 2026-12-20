import { limits, type TestConfig } from './config'
import type { Sample } from './engine'

export type NotCounted = 'idle' | 'short' | 'practice' | 'lesson' | 'repeat'

/** A timed test without a key press in its last seconds was walked away from. */
const IDLE_SECONDS = 5

/** Why a test says too little about your speed to belong in the history, if it does. */
export function notCounted(
  config: TestConfig,
  samples: Sample[],
  wordCount: number,
  repeated = false,
): NotCounted | undefined {
  if (config.mode === 'practice') return 'practice'
  if (config.mode === 'lesson') return 'lesson'
  if (repeated) return 'repeat'
  if (config.mode === 'time' && samples.slice(-IDLE_SECONDS).every((s) => s.raw === 0)) return 'idle'
  if (config.mode === 'custom' && wordCount < limits.words.min) return 'short'
  return undefined
}

export const notCountedText: Record<NotCounted, string> = {
  idle: `Not saved: you stopped typing for the last ${IDLE_SECONDS} seconds.`,
  practice: "Practice isn't saved to your history, as it's made of your hardest words. It does update your keys.",
  lesson: "Lessons aren't saved to your history. They do update your keys.",
  repeat: "Not saved to your history, as you'd already typed these words. It does update your keys.",
  short: `Not saved: texts under ${limits.words.min} words are too short to measure your speed.`,
}
