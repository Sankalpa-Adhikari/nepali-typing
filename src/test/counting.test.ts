import { describe, expect, it } from 'vitest'
import { makeConfig, type Mode, type TestConfig } from './config'
import { canRace, countTest, kindOf } from './counting'

const config = (mode: Mode, amount?: unknown, content = {}): TestConfig =>
  makeConfig(mode, amount, { punctuation: false, numbers: false, ...content })

/** One press at each of these seconds. */
const presses = (...seconds: number[]) =>
  seconds.map((s) => ({ at: s * 1000, word: 0, expected: 'घ', typed: 'घ', onTrack: true }))

/** A test of 20 seconds, with a press at the start of every second except the last few. */
function typed({ idle = 0, words = 25, rule = 'free' as const } = {}) {
  return {
    words: Array.from({ length: words }, () => 'घर'),
    samples: Array.from({ length: 20 }, (_, i) => ({ wpm: 30, raw: i < 20 - idle ? 30 : 0, errors: 0 })),
    log: presses(...Array.from({ length: 20 - idle }, (_, i) => i)),
    rule: rule as 'free' | 'stop' | 'final',
    startedAt: 1000,
    endedAt: 21_000,
  }
}

const all = { notCounted: undefined, canBeBest: true, dailySeconds: 20, textMovesOn: false }
const noBest = { ...all, canBeBest: false }
const abandoned = { notCounted: 'abandoned', canBeBest: false, dailySeconds: 0, textMovesOn: false }
const stop = { ...typed(), rule: 'stop' as const }

describe('countTest', () => {
  it.each([
    ['time', config('time', 15), typed(), false, all],
    ['time, paused for four seconds at the end', config('time', 15), typed({ idle: 4 }), false, all],
    ['time, abandoned', config('time', 15), typed({ idle: 5 }), false, abandoned],
    ['time, repeated', config('time', 15), typed(), true, { ...noBest, notCounted: 'repeat' }],
    ['time, repeated and abandoned', config('time', 15), typed({ idle: 5 }), true, abandoned],
    ['time, stop on error', config('time', 15), stop, false, noBest],
    ['words', config('words', 25), typed(), false, all],
    ['words, with a pause at the end', config('words', 25), typed({ idle: 9 }), false, all],
    ['words, repeated', config('words', 25), typed(), true, { ...noBest, notCounted: 'repeat' }],
    ['words, stop on error', config('words', 25), stop, false, noBest],
    ['quote, however short', config('quote', 'short'), typed({ words: 4 }), false, noBest],
    ['custom', config('custom', 'ta'), typed({ words: 10 }), false, { ...noBest, textMovesOn: true }],
    [
      'custom, short',
      config('custom', 'ta'),
      typed({ words: 9 }),
      false,
      { ...noBest, notCounted: 'short', textMovesOn: true },
    ],
    ['custom, repeated', config('custom', 'ta'), typed(), true, { ...noBest, notCounted: 'repeat' }],
    ['document', config('document', 20), typed(), false, noBest],
    ['document, abandoned', config('document', 20), typed({ idle: 5 }), false, abandoned],
    ['document, finished early after a pause', config('document', 60), typed({ idle: 5 }), false, noBest],
    ['document, short', config('document', 60), typed({ words: 9 }), false, { ...noBest, notCounted: 'short' }],
    ['practice', config('practice', 'weak'), typed(), false, { ...noBest, notCounted: 'practice' }],
    ['lesson', config('lesson'), typed(), false, { ...noBest, notCounted: 'lesson' }],
  ])('%s', (_, config, test, repeated, expected) => {
    expect(countTest(config, test, repeated)).toEqual(expected)
  })
})

describe('daily time', () => {
  const daily = (mode: Mode, seconds: number[], end: number) =>
    countTest(config(mode), { ...typed(), log: presses(...seconds), endedAt: 1000 + end * 1000 }, false).dailySeconds

  it('has only the first 10 seconds of a pause', () => {
    expect(daily('lesson', [0, 10, 20], 20)).toBe(20)
    expect(daily('lesson', [0, 11, 20], 20)).toBe(19)
    expect(daily('lesson', [0, 5, 3605, 3610], 3610)).toBe(20)
  })

  it('shortens every pause, in any kind of test', () => {
    for (const mode of ['time', 'words', 'quote', 'custom', 'practice', 'lesson'] as const)
      expect(daily(mode, [0, 30, 60, 62], 62)).toBe(22)
  })

  it('ignores when a key came after the end, as it can when the computer wakes up', () => {
    expect(daily('time', [0, 9, 18, 27, 3600], 30)).toBe(30)
    expect(daily('time', [0, 15, 3600, 3601], 30)).toBe(20)
  })

  it('shortens a pause before the end', () => {
    expect(daily('words', [0, 5], 65)).toBe(15)
  })
})

describe('kindOf', () => {
  const id = (config: TestConfig, stopOnError?: boolean) => kindOf({ config, stopOnError }).id

  it('tells apart tests that do not compare', () => {
    const kinds = [
      id(config('time', 60)),
      id(config('time', 30)),
      id(config('words', 60)),
      id(config('time', 60, { punctuation: true })),
      id(config('time', 60, { numbers: true })),
      id(config('time', 60, { level: 'hard' })),
      id(config('time', 60), true),
      id(config('quote', 'short')),
      id(config('custom', 'ta')),
      id(config('custom', 'tb')),
      id(config('document', 60)),
      id(config('document', 300)),
      id(config('document', 60, { text: 'ta' })),
    ]
    expect(new Set(kinds).size).toBe(kinds.length)
  })

  it('ignores options that make no difference to the words', () => {
    expect(id(config('quote', 'short', { punctuation: true, level: 'hard' }))).toBe(id(config('quote', 'short')))
    expect(id(config('time', 60), false)).toBe(id(config('time', 60)))
  })

  it('has a personal best only for time and words', () => {
    const hasBest = (mode: Mode, stopOnError?: boolean) => kindOf({ config: config(mode), stopOnError }).hasBest
    expect((['time', 'words', 'quote', 'custom', 'practice', 'lesson'] as const).filter((m) => hasBest(m))).toEqual([
      'time',
      'words',
    ])
    expect(hasBest('time', true)).toBe(false)
  })
})

describe('canRace', () => {
  it('follows earlier speeds only where there is a history, and never in a lesson', () => {
    for (const mode of ['time', 'words', 'quote', 'custom'] as const)
      for (const pace of ['best', 'average', 'custom'] as const) expect(canRace(config(mode), pace)).toBe(true)
    expect(canRace(config('practice'), 'custom')).toBe(true)
    expect(canRace(config('practice'), 'best')).toBe(false)
    expect(canRace(config('practice'), 'average')).toBe(false)
    expect(canRace(config('lesson'), 'custom')).toBe(false)
    expect(canRace(config('document'), 'custom')).toBe(false)
  })
})
