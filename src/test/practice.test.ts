import { describe, expect, it } from 'vitest'
import { createTest, reduce, type TestState } from './engine'
import { rankKeys, updateKeys, usualSlip, weakKeys } from './keys'
import { practiseWords, weakKeyWords } from './practice'
import { reviewWords, wordsToPractise } from './review'

/** Types one character every `step` ms; ' ' is space and '<' is Backspace. */
function type(words: string[], text: string, step = 100): TestState {
  return [...text].reduce(
    (s, char, i) => {
      const now = 1000 + i * step
      if (char === ' ') return reduce(s, { type: 'space', now })
      if (char === '<') return reduce(s, { type: 'backspace' })
      return reduce(s, { type: 'insert', char, now })
    },
    createTest(words, true),
  )
}

describe('log', () => {
  it('records what was expected, and whether the word was still right', () => {
    expect(type(['घर', 'म'], 'गरक ').log).toEqual([
      { at: 0, word: 0, expected: 'घ', typed: 'ग', onTrack: true },
      { at: 100, word: 0, expected: 'र', typed: 'र', onTrack: false },
      { at: 200, word: 0, expected: ' ', typed: 'क', onTrack: false },
      { at: 300, word: 0, expected: ' ', typed: ' ', onTrack: false },
    ])
  })

  it('expects the letter after a skipped joiner', () => {
    const log = type(['गर्\u200dयो', 'म'], 'गर्यो').log
    expect(log.map((p) => p.expected).join('')).toBe('गर्यो')
    expect(log.every((p) => p.typed === p.expected && p.onTrack)).toBe(true)
    expect(type(['गर्\u200dयो', 'म'], 'गर्ज').log[3]).toMatchObject({ expected: 'य', typed: 'ज' })
  })
})

describe('reviewWords', () => {
  it('reports mistakes, speed and the first slip', () => {
    const review = reviewWords(type(['घर', 'किन', 'म', 'र'], 'घर कीन म<म '))
    expect(review).toHaveLength(3)
    // 2 keys and a space, less the key that started the clock, in 200 ms.
    expect(review[0]).toEqual({ word: 'घर', typed: 'घर', misses: 0, wpm: 120 })
    expect(review[1]).toMatchObject({ typed: 'कीन', slip: { expected: 'ि', typed: 'ी' } })
    expect(review[2]).toMatchObject({ typed: 'म', misses: 0 })
  })

  it('counts corrected mistakes', () => {
    expect(reviewWords(type(['घर', 'म'], 'घन<र '))[0]).toMatchObject({ typed: 'घर', misses: 1 })
  })

  it('counts submitting a word early as a mistake', () => {
    expect(reviewWords(type(['घर', 'म'], 'घ '))[0]).toMatchObject({ misses: 1, slip: { expected: 'र', typed: ' ' } })
  })
})

describe('wordsToPractise', () => {
  const ok = (word: string, wpm: number) => ({ word, typed: word, misses: 0, wpm })

  it('adds up misses per word, and picks the slowest fifth of the rest', () => {
    const fine = Array.from({ length: 10 }, (_, i) => ok(`शब्द${i}`, 50 + i))
    const { missed, slow } = wordsToPractise([
      { ...ok('घर', 10), misses: 1 },
      { ...ok('किन', 10), misses: 3 },
      { ...ok('घर', 10), misses: 4 },
      ...fine,
    ])
    expect(missed).toEqual([
      { word: 'घर', weight: 4 },
      { word: 'किन', weight: 4 },
    ])
    expect(slow.map((w) => w.word)).toEqual(['शब्द0', 'शब्द1'])
  })

  it('does not call words slow in a short test', () => {
    expect(wordsToPractise([ok('शब्द', 5), ok('नेपाल', 50)])).toEqual({ missed: [], slow: [] })
  })
})

describe('practiseWords', () => {
  it('repeats words by weight, fills up, and avoids doubles', () => {
    for (let i = 0; i < 50; i++) {
      const list = practiseWords([{ word: 'क्षेत्र', weight: 4 }])
      expect(list).toHaveLength(20)
      expect(list.filter((w) => w === 'क्षेत्र').length).toBeGreaterThanOrEqual(4)
      expect(list.some((w, j) => w === list[j - 1])).toBe(false)
    }
  })

  it('needs no filling with enough words', () => {
    const list = practiseWords(Array.from({ length: 10 }, (_, i) => ({ word: `श${i}`, weight: 3 })))
    expect(list).toHaveLength(30)
  })
})

describe('key statistics', () => {
  it('learns misses, time and what was pressed instead', () => {
    const log = type(['नण', 'नण', 'नण', 'म'], 'नन नण नन ', 200).log
    const stats = updateKeys({}, log)
    expect(stats['ण']).toEqual({ count: 3, miss: 0.666667, ms: 200, instead: { न: 0.666667 } })
    expect(stats['न']).toMatchObject({ count: 3, miss: 0 })
    expect(usualSlip('ण', stats['ण']!)).toEqual({ typed: 'न', shiftOnly: true })
  })

  it('ignores the rest of a word after a mistake, and long pauses', () => {
    expect(Object.keys(updateKeys({}, type(['घर', 'म'], 'गर').log))).toEqual(['घ'])
    expect(updateKeys({}, type(['घर', 'म'], 'घर', 5000).log)['र']?.ms).toBe(0)
  })

  it('forgets old mistakes as you improve', () => {
    let stats = updateKeys({}, type(['ण', 'म'], 'न').log)
    for (let i = 0; i < 200; i++) stats = updateKeys(stats, type(['ण', 'म'], 'ण').log)
    expect(stats['ण']?.miss).toBeLessThan(0.01)
    expect(stats['ण']?.count).toBe(50)
  })

  it('ranks and points out weak keys only with enough presses', () => {
    const stat = (count: number, miss: number, ms: number) => ({ count, miss, ms, instead: {} })
    const stats = {
      क: stat(50, 0, 200),
      ख: stat(50, 0.2, 200),
      ग: stat(50, 0, 900),
      घ: stat(2, 1, 900),
      न: stat(50, 0.01, 210),
    }
    expect(rankKeys(stats).map((r) => r.char)).toEqual(['ख', 'ग', 'न', 'क'])
    expect(weakKeys(stats)).toEqual(['ख', 'ग'])
  })

  it('picks words with the weak characters', () => {
    const stats = Object.fromEntries([...'कगतनमरसहािीोेु्'].map((c) => [c, { count: 50, miss: 0, ms: 200, instead: {} }]))
    const share = (list: string[]) => list.filter((w) => w.includes('भ')).length / list.length
    const weak = Array.from({ length: 20 }, () =>
      weakKeyWords({ ...stats, भ: { count: 50, miss: 0.5, ms: 900, instead: {} } }),
    ).flat()
    expect(share(weak)).toBeGreaterThan(0.5)
    expect(weakKeyWords({})).toHaveLength(25)
  })
})
