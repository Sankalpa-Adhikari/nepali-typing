import { describe, expect, it } from 'vitest'
import { bestKey, makeConfig, parseConfig, toSearch } from './config'
import { createTest, nextChar, reduce, type TestState } from './engine'
import { createQueue } from './queue'
import { computeStats, consistency } from './stats'
import { notCounted } from './validity'

/** Types text one character per `step` ms; ' ' is space and '<' is Backspace. */
function type(state: TestState, text: string, { start = 0, step = 100 } = {}): TestState {
  return [...text].reduce((s, char, i) => {
    const now = start + i * step
    if (char === ' ') return reduce(s, { type: 'space', now })
    if (char === '<') return reduce(s, { type: 'backspace' })
    return reduce(s, { type: 'insert', char, now })
  }, state)
}

describe('engine', () => {
  it('starts on the first key and ends when the last word is right', () => {
    const idle = createTest(['नेपाल', 'देश'], false)
    expect(type(idle, ' ').status).toBe('idle')
    const done = type(idle, 'नेपाल देश', { start: 500 })
    expect(done).toMatchObject({ status: 'done', startedAt: 500, endedAt: 1300, presses: { correct: 9, wrong: 0 } })
    expect(type(done, 'क')).toBe(done)
  })

  it('lets a wrong last word be submitted with space', () => {
    const wrong = type(createTest(['घर'], false), 'घन')
    expect(wrong.status).toBe('running')
    expect(type(wrong, ' ').status).toBe('done')
  })

  it('keeps extra characters up to a limit', () => {
    const state = type(createTest(['घर', 'म'], false), 'घर' + 'क'.repeat(20))
    expect(state.typed[0]).toBe('घर' + 'क'.repeat(8))
    expect(state.presses.wrong).toBe(8)
  })

  it('reopens the previous word only if it has a mistake', () => {
    expect(type(createTest(['घर', 'म'], false), 'घर <').typed).toEqual(['घर', ''])
    expect(type(createTest(['घर', 'म'], false), 'घन <').typed).toEqual(['घन'])
  })

  it('deletes a whole word, or reopens and clears the previous wrong one', () => {
    const del = (s: TestState) => reduce(s, { type: 'deleteWord' })
    expect(del(type(createTest(['नेपाल', 'म'], false), 'नेपा')).typed).toEqual([''])
    expect(del(type(createTest(['घर', 'म'], false), 'घन ')).typed).toEqual([''])
  })

  it('fills in a skipped joiner without counting it', () => {
    const test = createTest(['गर्\u200dयो', 'म'], false)
    const skipped = type(test, 'गर्यो')
    expect(skipped.typed[0]).toBe('गर्\u200dयो')
    expect(skipped.presses).toEqual({ correct: 5, wrong: 0 })
    expect(type(test, 'गर्\u200dयो').typed[0]).toBe('गर्\u200dयो')
    // Deleting back over it leaves no invisible character behind.
    expect(type(test, 'गर्य<').typed[0]).toBe('गर्')
  })

  describe('stop on error', () => {
    const stop = (words: string[]) => createTest(words, false, 'stop')

    it('counts a wrong key but stays until the right one', () => {
      const wrong = type(stop(['घर', 'म']), 'घनक')
      expect(wrong).toMatchObject({ typed: ['घ'], rejected: 'क', presses: { correct: 1, wrong: 2 } })
      expect(nextChar(wrong)).toBe('र')
      expect(type(wrong, 'र', { start: 300 })).toMatchObject({ typed: ['घर'], rejected: '' })
    })

    it('refuses an early space, and letters after the end of a word', () => {
      expect(type(stop(['घर', 'म']), 'घ ')).toMatchObject({ typed: ['घ'], rejected: ' ' })
      expect(type(stop(['घर', 'म']), 'घरर')).toMatchObject({ typed: ['घर'], rejected: 'र' })
      expect(type(stop(['घर', 'म']), 'घर म').status).toBe('done')
    })

    it('never deletes what was right with Backspace', () => {
      expect(type(stop(['घर', 'म']), 'घन<<')).toMatchObject({ typed: ['घ'], rejected: '' })
    })

    it('starts the clock on a wrong first key, still lets joiners be skipped, and survives a restart', () => {
      expect(type(stop(['घर']), 'न', { start: 500 })).toMatchObject({ status: 'running', startedAt: 500 })
      expect(type(stop(['गर्\u200dयो', 'म']), 'गर्यो').presses.wrong).toBe(0)
      expect(reduce(stop(['घर']), { type: 'restart', words: ['म'], endless: false }).rule).toBe('stop')
    })
  })

  it('never goes back without Backspace, and always has a next key', () => {
    const wrong = type(createTest(['घर', 'म'], false, 'final'), 'न<')
    expect(wrong.typed).toEqual(['न'])
    expect(nextChar(wrong)).toBe('र')
    expect(nextChar(type(wrong, 'रर'))).toBe(' ')
    expect(type(wrong, 'र <').typed).toEqual(['नर', ''])
  })

  it('ignores space at the end of an endless test and accepts more words', () => {
    const state = type(createTest(['घर'], true), 'घर ')
    expect(state).toMatchObject({ status: 'running', typed: ['घर'] })
    expect(type(reduce(state, { type: 'addWords', words: ['म'] }), ' ').typed).toEqual(['घर', ''])
  })

  it('knows the next key', () => {
    const test = createTest(['गर्\u200dयो', 'म'], false)
    expect(nextChar(test)).toBe('ग')
    expect(nextChar(type(test, 'गर्'))).toBe('य')
    expect(nextChar(type(test, 'गर्यो'))).toBe(' ')
    expect(nextChar(type(test, 'क'))).toBeUndefined()
  })
})

describe('stats', () => {
  it('matches a hand-worked example', () => {
    // "नेपाल " scores 6, the wrong "देन " scores 0, "म" scores 1: 7 characters in 6 s = 14 WPM.
    let state = type(createTest(['नेपाल', 'देश', 'मन'], true), 'नेपाल देन म')
    state = reduce(state, { type: 'finish', now: 6000 })
    // 11 presses in 6 s = 22 raw; the wrong न and the space after it are the 2 misses.
    expect(computeStats(state)).toMatchObject({ wpm: 14, raw: 22, accuracy: 81.82, seconds: 6 })
    expect(computeStats(state).characters).toEqual({ correct: 8, incorrect: 1, extra: 0, missed: 0 })
  })

  it('counts missed and extra characters', () => {
    const state = type(createTest(['नेपाल', 'घर', 'म'], true), 'नेप घरर ')
    expect(computeStats({ ...state, endedAt: 1000 }).characters).toEqual({
      correct: 5,
      incorrect: 0,
      extra: 1,
      missed: 2,
    })
  })

  it('samples each second separately', () => {
    let state = type(createTest(['नेपाल', 'देश'], true), 'नेपाल')
    state = reduce(state, { type: 'tick', now: 1000 })
    state = type(state, ' दन', { start: 1000 })
    state = reduce(state, { type: 'tick', now: 2000 })
    expect(state.samples).toEqual([
      { wpm: 60, raw: 60, errors: 0 },
      { wpm: 36, raw: 36, errors: 1 },
    ])
  })

  it('samples the last partial second unless it is very short', () => {
    const run = (end: number) => {
      const state = reduce(type(createTest(['नेपाल', 'देश'], true), 'नेपाल'), { type: 'tick', now: 1000 })
      return reduce(type(state, ' ', { start: 1000 }), { type: 'finish', now: end }).samples
    }
    expect(run(1500)).toEqual([expect.anything(), { wpm: expect.closeTo(48), raw: 24, errors: 0 }])
    expect(run(1200)).toHaveLength(1)
  })

  it('rates steadiness', () => {
    expect(consistency([50, 50, 50])).toBe(100)
    expect(consistency([10, 90, 10, 90])).toBeLessThan(40)
    expect(consistency([0, 0])).toBe(0)
  })
})

describe('config', () => {
  it('round-trips through the URL', () => {
    const hard = makeConfig('words', 50, { punctuation: false, numbers: false, level: 'hard' })
    expect(toSearch(hard)).toEqual({ mode: 'words', amount: 50, level: 'hard' })
    expect(parseConfig(toSearch(hard))).toEqual(hard)
    expect(bestKey(hard)).toBe('words-50-hard')
    // Settings and results from before there were levels.
    expect(parseConfig({ mode: 'words', amount: 50, punctuation: false, numbers: false })).toEqual({
      ...hard,
      level: 'common',
    })
    expect(bestKey(makeConfig('words', 50, { punctuation: false, numbers: false }))).toBe('words-50')
    const config = makeConfig('words', 50, { punctuation: true, numbers: false })
    expect(toSearch(config)).toEqual({ mode: 'words', amount: 50, punctuation: true })
    expect(parseConfig(toSearch(config))).toEqual(config)
  })

  it('repairs bad input', () => {
    for (const amount of [7, 3601, 30.5, '60', undefined])
      expect(parseConfig({ mode: 'time', amount })?.amount).toBe(30)
    expect(parseConfig({ mode: 'time', amount: 45 })?.amount).toBe(45)
    expect(parseConfig({ mode: 'words', amount: 1000 })?.amount).toBe(1000)
    expect(parseConfig({ mode: 'nope' })).toBeUndefined()
    expect(parseConfig(null)).toBeUndefined()
  })

  it('keeps separate bests per kind of test', () => {
    expect(bestKey(makeConfig('time', 60, { punctuation: true, numbers: true }))).toBe('time-60-p-n')
    expect(bestKey(makeConfig('quote', 'short', { punctuation: false, numbers: false }))).toBeUndefined()
  })
})

describe('notCounted', () => {
  const toggles = { punctuation: false, numbers: false }
  const samples = (...raw: number[]) => raw.map((r) => ({ wpm: 0, raw: r, errors: 0 }))

  it('spots a test that was walked away from', () => {
    const time = makeConfig('time', 15, toggles)
    expect(notCounted(time, samples(60, 60, 0, 0, 0, 0, 0), 100)).toBe('idle')
    expect(notCounted(time, samples(60, 60, 0, 0, 0, 0, 12), 100)).toBeUndefined()
  })

  it('spots a text too short to measure', () => {
    expect(notCounted(makeConfig('custom', null, toggles), samples(60), 9)).toBe('short')
    expect(notCounted(makeConfig('custom', null, toggles), samples(60), 10)).toBeUndefined()
    expect(notCounted(makeConfig('quote', 'short', toggles), samples(60), 4)).toBeUndefined()
  })
})

describe('createQueue', () => {
  it('uses every item before repeating one, and never twice in a row', () => {
    const next = createQueue(['क', 'ख', 'ग'])
    let last: string | undefined
    for (let round = 0; round < 100; round++) {
      const items = [next(), next(), next()]
      expect(new Set(items).size).toBe(3)
      expect(items[0]).not.toBe(last)
      last = items[2]
    }
  })

  it('works with a single item', () => {
    const next = createQueue(['क'])
    expect([next(), next()]).toEqual(['क', 'क'])
  })
})
