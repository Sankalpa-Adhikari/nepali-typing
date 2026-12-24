import { describe, expect, it } from 'vitest'
import {
  createFalling,
  type FallingState,
  fallingAccuracy,
  fallingWords,
  LANES,
  nextFallingChar,
  reduceFalling,
} from './falling'

const tick = (state: FallingState, ms: number, ...offer: string[]) =>
  reduceFalling(state, { type: 'tick', ms, offer, lane: 0 })
const type = (state: FallingState, text: string) =>
  [...text].reduce((s, char) => reduceFalling(s, { type: 'press', char }), state)
const shown = (state: FallingState) => state.falling.map(({ word }) => word)

/** Two words on screen. */
const two = () => tick(tick(createFalling(), 0, 'घर'), 5000, 'पानी')

describe('words coming in', () => {
  it('start with different characters, and in different lanes', () => {
    const state = tick(tick(createFalling(), 0, 'घर'), 5000, 'घडी', 'पानी')
    expect(shown(state)).toEqual(['घर', 'पानी'])
    expect(new Set(state.falling.map(({ lane }) => lane)).size).toBe(2)
    expect(state.falling.every(({ lane }) => lane < LANES)).toBe(true)
  })

  it('come at intervals, or at once when none is left', () => {
    const one = tick(createFalling(), 0, 'घर')
    expect(shown(tick(one, 1000, 'पानी'))).toEqual(['घर'])
    expect(shown(tick(type(one, 'घर'), 16, 'पानी'))).toEqual(['पानी'])
  })

  it("don't come right back, unless there is no other", () => {
    const state = type(tick(createFalling(), 0, 'घर'), 'घर')
    expect(shown(tick(state, 16, 'घर', 'पानी'))).toEqual(['पानी'])
    expect(shown(tick(state, 16, 'घर'))).toEqual(['घर'])
  })

  it('fall faster with every word caught, down to a limit', () => {
    const time = (caught: number) =>
      tick({ ...createFalling(), caught: Array<string>(caught).fill('घर') }, 0, 'पानी').falling[0]!.total
    expect(time(0)).toBe(18_000)
    expect(time(10)).toBe(15_000)
    expect(time(500)).toBe(6000)
  })
})

describe('typing', () => {
  it('picks a word by its first character and sticks to it', () => {
    const state = type(two(), 'पा')
    expect(state).toMatchObject({ typed: 'पा', presses: { right: 2, wrong: 0 } })
    expect(nextFallingChar(state)).toBe('न')
    // घ is for the other word, so it's wrong here.
    expect(type(state, 'घ')).toMatchObject({ typed: 'पा', slipped: true, presses: { right: 2, wrong: 1 } })
    const caught = type(state, 'नी')
    expect(caught).toMatchObject({ caught: ['पानी'], score: 4, target: undefined, typed: '' })
    expect(shown(caught)).toEqual(['घर'])
  })

  it('lets go of a word with Backspace', () => {
    const state = reduceFalling(type(two(), 'पा'), { type: 'release' })
    expect(type(state, 'घर').caught).toEqual(['घर'])
  })

  it('does without the invisible joiners', () => {
    expect(type(tick(createFalling(), 0, 'गर्‍यो'), 'गर्यो').caught).toEqual(['गर्‍यो'])
  })

  it('counts a key that no word starts with as wrong', () => {
    expect(fallingAccuracy(type(two(), 'कघर'))).toBeCloseTo(66.7, 1)
  })
})

describe('landing', () => {
  it('takes a life and lets go of the word', () => {
    const state = tick(type(two(), 'घ'), 13_000, 'आमा')
    expect(state).toMatchObject({ lives: 2, missed: ['घर'], target: undefined, typed: '', over: false })
  })

  it('ends the game the third time', () => {
    let state = createFalling()
    for (const word of ['घर', 'पानी', 'आमा']) state = tick(tick(state, 0, word), 20_000)
    expect(state).toMatchObject({ lives: 0, over: true, missed: ['घर', 'पानी', 'आमा'] })
    expect(type(state, 'घ')).toBe(state)
    // Nobody was there.
    expect(fallingWords(state)).toEqual([])
  })
})

it('brings the words that landed back for review', () => {
  const state = tick(type(two(), 'पानी'), 13_000)
  expect(fallingWords(state).map(({ word, misses }) => [word, misses])).toEqual([
    ['पानी', 0],
    ['घर', 1],
  ])
})
