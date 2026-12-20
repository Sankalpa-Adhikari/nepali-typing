import { describe, expect, it } from 'vitest'
import { createTest, netWpm, reduce } from './engine'
import { msPerKey, paceSpeed, positionAfter } from './pace'

describe('pace', () => {
  it('finds the place after a number of keys', () => {
    const words = ['घर', 'म', 'गर्\u200dयो']
    const places = [0, 1, 2, 3, 4, 5, 6, 8, 9].map((keys) => positionAfter(words, keys))
    expect(places.map((p) => [p.word, p.chars])).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
      [2, 0],
      [2, 1],
      [2, 3],
      [2, 5],
    ])
    expect(positionAfter(words, 500)).toEqual({ word: 2, chars: 6 })
  })

  it('keeps level with someone typing at that speed', () => {
    const words = ['नेपाल', 'घर', 'देश']
    const step = msPerKey(40)
    let state = createTest(words, false)
    ;[...'नेपाल घर दे'].forEach((char, i) => {
      const now = 1000 + i * step
      state = reduce(state, char === ' ' ? { type: 'space', now } : { type: 'insert', char, now })
    })
    const elapsed = 11 * step
    expect(netWpm(state, 1000 + elapsed)).toBeCloseTo(40)
    expect(positionAfter(words, Math.floor(elapsed / step + 1e-9))).toEqual({ word: 2, chars: 2 })
  })

  it('picks the speed', () => {
    const earlier = [90, ...Array.from({ length: 10 }, (_, i) => 30 + i)]
    expect(paceSpeed('best', 50, earlier)).toBe(90)
    expect(paceSpeed('average', 50, earlier)).toBe(34.5)
    expect(paceSpeed('custom', 50, [])).toBe(50)
    expect(paceSpeed('off', 50, earlier)).toBeUndefined()
    expect(paceSpeed('best', 50, [])).toBeUndefined()
    expect(paceSpeed('average', 50, [])).toBeUndefined()
  })
})
