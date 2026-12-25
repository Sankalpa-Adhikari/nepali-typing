import { isJoiner } from '../nepali/layout'
import { at } from '../util'

// The typing test as a pure state machine. Every action that depends on the clock
// carries `now` (performance.now()), so a test run is fully reproducible.

/** One point per second of the test. */
export type Sample = {
  /** Net WPM from the start up to here. */
  wpm: number
  /** Speed of all key presses within this second alone. */
  raw: number
  errors: number
}

export type Press = {
  /** ms since the test started */
  at: number
  /** Which word it was for. */
  word: number
  /** The right character: a space when the word was already complete. */
  expected: string
  typed: string
  /** Everything before it in the word was right. */
  onTrack: boolean
}

/**
 * What happens after a mistake. `free`: it can be deleted or left. `stop`: a wrong key isn't
 * taken, so you can't go on until it's right. `final`: nothing can be deleted.
 */
export const mistakeRules = ['free', 'stop', 'final'] as const
export type MistakeRule = (typeof mistakeRules)[number]

export type TestState = {
  words: string[]
  /** What was typed for each word reached so far; the last entry is the current word. */
  typed: string[]
  status: 'idle' | 'running' | 'done'
  /** More words keep coming, so reaching the last one doesn't end the test. */
  endless: boolean
  rule: MistakeRule
  /** Started over with the same words, after some of them were typed. */
  repeated: boolean
  /** With the rule `stop`: the wrong character pressed last, shown but not taken. */
  rejected: string
  startedAt: number
  endedAt: number
  presses: { correct: number; wrong: number }
  /** The press counts when the last sample was taken. */
  sampled: { correct: number; wrong: number }
  samples: Sample[]
  /** Every press of a character or space, in order. */
  log: Press[]
}

export type Action =
  | { type: 'restart'; words: string[]; endless: boolean }
  /** Starts over with the same words. */
  | { type: 'repeat' }
  | { type: 'insert'; char: string; now: number }
  | { type: 'space'; now: number }
  | { type: 'backspace' }
  | { type: 'deleteWord' }
  | { type: 'addWords'; words: string[] }
  | { type: 'tick'; now: number }
  | { type: 'finish'; now: number }

/** Extra characters accepted past the end of a word before further ones are dropped. */
const MAX_EXTRA = 8

export function createTest(words: string[], endless: boolean, rule: MistakeRule = 'free'): TestState {
  return {
    words,
    typed: [''],
    status: 'idle',
    endless,
    rule,
    repeated: false,
    rejected: '',
    startedAt: 0,
    endedAt: 0,
    presses: { correct: 0, wrong: 0 },
    sampled: { correct: 0, wrong: 0 },
    samples: [],
    log: [],
  }
}

export function reduce(state: TestState, action: Action): TestState {
  if (action.type === 'restart') return createTest(action.words, action.endless, state.rule)
  if (state.status === 'done') return state
  switch (action.type) {
    case 'repeat':
      // Before the first key there is nothing to repeat, and it still counts.
      if (state.status === 'idle') return state
      return { ...createTest(state.words, state.endless, state.rule), repeated: true }
    case 'insert':
      return insert(state, action.char, action.now)
    case 'space':
      return space(state, action.now)
    case 'backspace':
      return backspace(state, false)
    case 'deleteWord':
      return backspace(state, true)
    case 'addWords':
      return { ...state, words: [...state.words, ...action.words] }
    case 'tick':
      return state.status === 'running' ? sample(state, action.now) : state
    case 'finish':
      return state.status === 'running' ? end(state, action.now) : state
  }
}

function insert(state: TestState, char: string, now: number): TestState {
  const index = state.typed.length - 1
  const expected = at(state.words, index)
  const current = at(state.typed, index)
  if (current.length >= expected.length + MAX_EXTRA) return state

  const joiner = expected[current.length]
  // Zero-width joiners (गर्‍यो) are invisible and awkward to type, so skipping one is fine.
  const skipsJoiner = isJoiner(joiner) && char !== joiner && char === expected[current.length + 1]
  const next = current + (skipsJoiner ? joiner : '') + char
  const correct = char === expected[next.length - 1]

  const started: TestState = state.status === 'idle' ? { ...state, status: 'running', startedAt: now } : state
  if (state.rule === 'stop' && !correct) return reject(started, char, now)
  const result: TestState = {
    ...started,
    rejected: '',
    typed: [...state.typed.slice(0, -1), next],
    presses: press(state, correct),
    log: record(started, char, now),
  }
  const finished = !state.endless && index === state.words.length - 1 && next === expected
  return finished ? end(result, now) : result
}

function space(state: TestState, now: number): TestState {
  const index = state.typed.length - 1
  if (state.typed[index] === '') return state
  if (state.rule === 'stop' && state.typed[index] !== state.words[index]) return reject(state, ' ', now)
  const pressed = {
    ...state,
    presses: press(state, state.typed[index] === state.words[index]),
    log: record(state, ' ', now),
  }
  if (index === state.words.length - 1) {
    // An endless test tops its words up well before this; ignore the key if it hasn't.
    return state.endless ? state : end(pressed, now)
  }
  return { ...pressed, rejected: '', typed: [...state.typed, ''] }
}

/** Counts a wrong key without taking it. */
function reject(state: TestState, char: string, now: number): TestState {
  return { ...state, rejected: char, presses: press(state, false), log: record(state, char, now) }
}

function backspace(state: TestState, wholeWord: boolean): TestState {
  if (state.rule === 'final') return state
  // The text so far is always right, so Backspace only takes the wrong key away, as you'd expect after a mistake.
  if (state.rule === 'stop') return state.rejected ? { ...state, rejected: '' } : state
  const index = state.typed.length - 1
  const current = at(state.typed, index)
  if (current !== '') {
    let next = wholeWord ? '' : current.slice(0, -1)
    // Don't leave an invisible joiner behind: it would look as if nothing is left to delete.
    if (isJoiner(next[next.length - 1])) next = next.slice(0, -1)
    return { ...state, typed: [...state.typed.slice(0, -1), next] }
  }
  // Only a word with a mistake can be reopened.
  if (index === 0 || state.typed[index - 1] === state.words[index - 1]) return state
  const reopened = state.typed.slice(0, -1)
  return { ...state, typed: wholeWord ? [...reopened.slice(0, -1), ''] : reopened }
}

function press({ presses }: TestState, correct: boolean): TestState['presses'] {
  return correct ? { ...presses, correct: presses.correct + 1 } : { ...presses, wrong: presses.wrong + 1 }
}

/** The log with one more press. Takes the state from before the character is added. */
function record(state: TestState, char: string, now: number): Press[] {
  const word = state.typed.length - 1
  const expected = at(state.words, word)
  const text = at(state.typed, word)
  const press: Press = {
    at: Math.round(now - state.startedAt),
    word,
    expected: expectedChar(expected, text, char),
    typed: char,
    onTrack: expected.startsWith(text),
  }
  return [...state.log, press]
}

/** The right character at this point. Joiners may be skipped, so one only counts if it was typed. */
function expectedChar(word: string, typed: string, char?: string): string {
  const next = word[typed.length]
  return (isJoiner(next) && char !== next ? word[typed.length + 1] : next) ?? ' '
}

function end(state: TestState, now: number): TestState {
  // A test rarely ends on a full second. Sample what's left, unless it's too short to mean anything.
  const rest = now - lastSampleAt(state)
  const sampled = rest >= 500 || state.samples.length === 0 ? sample(state, now) : state
  return { ...sampled, status: 'done', endedAt: now }
}

const lastSampleAt = (state: TestState) => state.startedAt + state.samples.length * 1000

function sample(state: TestState, now: number): TestState {
  const { presses, sampled } = state
  const errors = presses.wrong - sampled.wrong
  const count = presses.correct - sampled.correct + errors
  return {
    ...state,
    sampled: presses,
    samples: [...state.samples, { wpm: netWpm(state, now), raw: toWpm(count, now - lastSampleAt(state)), errors }],
  }
}

/** The usual definition: five characters (here, five key presses) make one "word". */
export function toWpm(characters: number, ms: number): number {
  return ms > 0 ? characters / 5 / (ms / 60_000) : 0
}

/** Length in key presses, leaving out joiners, which never need typing. */
export function keyCount(text: string): number {
  return [...text].filter((char) => !isJoiner(char)).length
}

/** Characters that count towards WPM: correct words with their space, plus a correct start of the current word. */
export function scoredCharacters({ words, typed }: TestState): number {
  const last = typed.length - 1
  return typed.reduce((sum, text, i) => {
    if (i < last) return text === words[i] ? sum + keyCount(text) + 1 : sum
    return at(words, i).startsWith(text) ? sum + keyCount(text) : sum
  }, 0)
}

export function netWpm(state: TestState, now: number): number {
  return toWpm(scoredCharacters(state), now - state.startedAt)
}

/** The next character to press: a space at the end of a word, undefined when only Backspace helps. */
export function nextChar({ words, typed, status, rule }: TestState): string | undefined {
  if (status === 'done') return undefined
  const word = at(words, typed.length - 1)
  const text = at(typed, typed.length - 1)
  if (rule !== 'final' && !word.startsWith(text)) return undefined
  return expectedChar(word, text)
}
