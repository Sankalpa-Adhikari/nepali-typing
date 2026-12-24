import { isJoiner } from '../nepali/layout'
import { keyCount } from './engine'
import type { ReviewWord } from './review'

// The falling words game as a pure state machine: words come down, and have to be typed before
// they land. Chance and the clock come in with the actions, so a game is reproducible.

export const LANES = 5
export const LIVES = 3
/** Seconds a word takes to land, at first and at the fastest. */
const FALL = { slowest: 18, fastest: 6 }
/** How much faster each word caught makes the next ones, in seconds. */
const FASTER = 0.3
/** A new word comes after this part of a fall, or at once when there is none left. */
const SPACING = 0.25
/** A word doesn't come back before this many others. */
const NO_REPEAT = 15

export type FallingWord = {
  id: number
  word: string
  lane: number
  /** ms from top to bottom, and how many of them are left. */
  total: number
  left: number
}

export type FallingState = {
  falling: FallingWord[]
  /** The id of the word being typed. */
  target: number | undefined
  typed: string
  lives: number
  score: number
  caught: string[]
  missed: string[]
  presses: { right: number; wrong: number }
  /** The last key was wrong. */
  slipped: boolean
  /** ms played, and when keys were pressed on that clock. */
  clock: number
  times: number[]
  untilNext: number
  /** The latest words that came, so that they don't come right back. */
  recent: string[]
  nextId: number
  over: boolean
}

export type FallingAction =
  /** `offer`: words to choose the next one from. `lane`: where to put it, if that's free. */
  | { type: 'tick'; ms: number; offer: readonly string[]; lane: number }
  | { type: 'press'; char: string }
  /** Lets go of the word being typed. */
  | { type: 'release' }
  | { type: 'end' }

export const createFalling = (): FallingState => ({
  falling: [],
  target: undefined,
  typed: '',
  lives: LIVES,
  score: 0,
  caught: [],
  missed: [],
  presses: { right: 0, wrong: 0 },
  slipped: false,
  clock: 0,
  times: [],
  untilNext: 0,
  recent: [],
  nextId: 0,
  over: false,
})

export function reduceFalling(state: FallingState, action: FallingAction): FallingState {
  if (state.over) return state
  switch (action.type) {
    case 'tick':
      return spawn(fall(state, action.ms), action.offer, action.lane)
    case 'press':
      return press(state, action.char)
    case 'release':
      return { ...state, target: undefined, typed: '', slipped: false }
    case 'end':
      return { ...state, over: true }
  }
}

function fall(state: FallingState, ms: number): FallingState {
  const moved = state.falling.map((word) => ({ ...word, left: word.left - ms }))
  const landed = moved.filter((word) => word.left <= 0)
  const lives = Math.max(0, state.lives - landed.length)
  const lostTarget = landed.some((word) => word.id === state.target)
  return {
    ...state,
    clock: state.clock + ms,
    untilNext: state.untilNext - ms,
    falling: moved.filter((word) => word.left > 0),
    missed: [...state.missed, ...landed.map(({ word }) => word)],
    lives,
    over: lives === 0,
    ...(lostTarget && { target: undefined, typed: '' }),
  }
}

/** Whether the next tick wants a word, so that words are only drawn when they're used. */
export const wantsWord = ({ over, untilNext, falling }: FallingState, ms = 0): boolean =>
  !over && (untilNext - ms <= 0 || falling.length === 0)

function spawn(state: FallingState, offer: readonly string[], lane: number): FallingState {
  if (!wantsWord(state)) return state
  // The first character says which word you mean, so no two on screen can share it.
  const free = offer.filter((option) => state.falling.every((other) => other.word[0] !== option[0]))
  const word = free.find((option) => !state.recent.includes(option)) ?? free[0]
  if (word === undefined) return state
  const taken = new Set(state.falling.slice(1 - LANES).map((other) => other.lane))
  const lanes = Array.from({ length: LANES }, (_, i) => (lane + i) % LANES)
  const total = Math.max(FALL.fastest, FALL.slowest - state.caught.length * FASTER) * 1000
  return {
    ...state,
    falling: [
      ...state.falling,
      { id: state.nextId, word, lane: lanes.find((l) => !taken.has(l)) ?? lane, total, left: total },
    ],
    recent: [...state.recent, word].slice(-NO_REPEAT),
    nextId: state.nextId + 1,
    untilNext: total * SPACING,
  }
}

function press(before: FallingState, char: string): FallingState {
  if (char === ' ') return before
  const state = { ...before, times: [...before.times, before.clock] }
  const wrong = { ...state, slipped: true, presses: { ...state.presses, wrong: state.presses.wrong + 1 } }
  const target =
    state.target === undefined
      ? state.falling.find(({ word }) => word[0] === char)
      : state.falling.find(({ id }) => id === state.target)
  if (!target) return wrong
  const next = target.word[state.typed.length]
  // As in a test, the invisible joiners may be left out.
  const skips = isJoiner(next) && char !== next && char === target.word[state.typed.length + 1]
  if (!skips && char !== next) return wrong
  const typed = state.typed + (skips ? next : '') + char
  const right = { ...state, slipped: false, presses: { ...state.presses, right: state.presses.right + 1 } }
  if (typed !== target.word) return { ...right, target: target.id, typed }
  return {
    ...right,
    falling: state.falling.filter((word) => word !== target),
    target: undefined,
    typed: '',
    caught: [...state.caught, target.word],
    score: state.score + keyCount(target.word),
  }
}

/** The character to press next, if a word has been chosen. */
export function nextFallingChar({ falling, target, typed }: FallingState): string | undefined {
  const word = falling.find(({ id }) => id === target)?.word
  const next = word?.[typed.length]
  return isJoiner(next) ? word?.[typed.length + 1] : next
}

/** Percent of the keys that were right. */
export const fallingAccuracy = ({ presses: { right, wrong } }: FallingState): number =>
  right + wrong ? (right / (right + wrong)) * 100 : 0

/** For the review. Nothing if no key was pressed, as nobody was there. */
export function fallingWords({ caught, missed, times }: FallingState): ReviewWord[] {
  if (times.length === 0) return []
  const entry = (misses: number) => (word: string) => ({ word, typed: word, misses, wpm: 0 })
  return [...caught.map(entry(0)), ...missed.map(entry(1))]
}
