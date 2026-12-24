import { splitClusters } from '../nepali/clusters'
import { isJoiner } from '../nepali/layout'
import type { Meanings } from '../nepali/meanings'
import { at } from '../util'
import type { ReviewWord } from './review'

// Two games of recalling words instead of copying them, as a pure state machine.
// `meaning`: read what a word means and type it. `spelling`: the word is there, except for one
// letter that sounds like another, such as ि and ी.

export const guessKinds = ['meaning', 'spelling'] as const
export type GuessKind = (typeof guessKinds)[number]

export type Question = {
  word: string
  meaning: string
  /** For `spelling`: what's around the part to choose, and what it can be. */
  choice?: { before: string; options: string[]; after: string }
}

export const ROUNDS = 10
const LENGTH = { min: 25, max: 130 }

/** Letters that sound alike in Nepali. */
const alike = ['िी', 'ुू', 'शषस', 'बव']

type Source = {
  words: readonly string[]
  meanings: Meanings
  /** Words that are also a word with one of those letters changed. */
  ambiguous: ReadonlySet<string>
}

/** A word with a single sense, as another sense may not be the one you know, and one that isn't given away. */
function byMeaning(word: string, { meanings }: Source): Question | undefined {
  const [meaning = '', ...more] = meanings[word] ?? []
  const stem = word.slice(0, Math.max(2, word.length - 2))
  const fits = meaning.length >= LENGTH.min && meaning.length <= LENGTH.max && !meaning.endsWith('…')
  return more.length === 0 && word.length > 2 && fits && !meaning.includes(stem) ? { word, meaning } : undefined
}

function bySpelling(word: string, { meanings, ambiguous }: Source, random: () => number): Question | undefined {
  const meaning = meanings[word]?.[0]
  const places = [...word].flatMap((char, index) => {
    const group = alike.find((letters) => letters.includes(char))
    return group ? [{ index, group }] : []
  })
  const place = places[Math.floor(random() * places.length)]
  // Some meanings use the word itself, which would show how it's spelled.
  if (!meaning || !place || ambiguous.has(word) || meaning.includes(word)) return undefined
  const clusters = splitClusters(word)
  let from = 0
  for (const [i, cluster] of clusters.entries()) {
    const offset = place.index - from
    if (offset < cluster.length) {
      return {
        word,
        meaning,
        choice: {
          before: clusters.slice(0, i).join(''),
          options: [...place.group].map((letter) => cluster.slice(0, offset) + letter + cluster.slice(offset + 1)),
          after: clusters.slice(i + 1).join(''),
        },
      }
    }
    from += cluster.length
  }
  return undefined
}

export function pickQuestions(kind: GuessKind, source: Source, random: () => number = Math.random): Question[] {
  const picked = new Map<string, Question>()
  // Far more tries than it takes, in case there are too few words that fit.
  for (let tries = 0; picked.size < ROUNDS && tries < 5000; tries++) {
    const word = at(source.words, Math.floor(random() * source.words.length))
    const question = kind === 'meaning' ? byMeaning(word, source) : bySpelling(word, source, random)
    if (question) picked.set(word, question)
  }
  return [...picked.values()]
}

/** How a question went. `helped`: with the hint. */
export type Answer = 'right' | 'helped' | 'shown'

export type GuessState = {
  questions: Question[]
  index: number
  typed: string
  /** `solved` waits for the space bar. `shown` waits until the word has been typed. */
  phase: 'asking' | 'solved' | 'shown' | 'done'
  hint: boolean
  /** Wrong tries at this question. */
  wrong: number
  answers: Answer[]
  /** When something was pressed, in ms since the first question. */
  times: number[]
}

export type GuessAction =
  | { type: 'press'; char: string; at: number }
  | { type: 'backspace'; wholeWord: boolean }
  | { type: 'hint'; at: number }
  | { type: 'show'; at: number }

export const createGuess = (questions: Question[]): GuessState => ({
  questions,
  index: 0,
  typed: '',
  phase: questions.length ? 'asking' : 'done',
  hint: false,
  wrong: 0,
  answers: [],
  times: [],
})

export function reduceGuess(state: GuessState, action: GuessAction): GuessState {
  if (state.phase === 'done') return state
  if (action.type === 'backspace') {
    if (state.phase === 'solved') return state
    return { ...state, typed: action.wholeWord ? '' : state.typed.slice(0, -1) }
  }
  const next = { ...state, times: [...state.times, action.at] }
  switch (action.type) {
    case 'hint':
      return state.phase === 'asking' ? { ...next, hint: true, typed: '' } : state
    case 'show':
      return state.phase === 'asking'
        ? { ...next, phase: 'shown', typed: '', answers: [...state.answers, 'shown'] }
        : state
    case 'press':
      return action.char === ' ' ? space(next) : type(next, action.char)
  }
}

function type(state: GuessState, char: string): GuessState {
  const { word, choice } = at(state.questions, state.index)
  if (state.phase === 'solved' || state.typed.length > word.length + 8) return state
  const joiner = word[state.typed.length]
  // As in a test, the invisible joiners may be left out.
  const skips = isJoiner(joiner) && char !== joiner && char === word[state.typed.length + 1]
  const typed = state.typed + (skips ? joiner : '') + char
  if (typed !== word) {
    // All of it with one of the other letters: that was the answer, and it was wrong.
    const chosen = choice?.options.some((option) => choice.before + option + choice.after === typed)
    return { ...state, typed, wrong: state.wrong + (chosen && state.phase === 'asking' ? 1 : 0) }
  }
  if (state.phase === 'shown') return { ...state, typed, phase: 'solved' }
  // Running through the options until one is taken isn't knowing it.
  const answer = state.hint || state.wrong > 0 ? 'helped' : 'right'
  return { ...state, typed, phase: 'solved', answers: [...state.answers, answer] }
}

function space(state: GuessState): GuessState {
  if (state.phase !== 'solved') {
    // The word is taken as soon as it's right, so the space bar says "is this it?".
    return state.typed === '' ? state : { ...state, typed: '', wrong: state.wrong + (state.phase === 'asking' ? 1 : 0) }
  }
  const index = state.index + 1
  if (index === state.questions.length) return { ...state, phase: 'done' }
  return { ...state, index, typed: '', phase: 'asking', hint: false, wrong: 0 }
}

/** Percent, with half for a word that took help. */
export function guessAccuracy({ answers }: GuessState): number {
  const points = answers.reduce((sum, answer) => sum + { right: 1, helped: 0.5, shown: 0 }[answer], 0)
  return answers.length ? (points / answers.length) * 100 : 0
}

/** For the review: only a word that had to be shown counts as missed. */
export const guessedWords = ({ questions, answers }: GuessState): ReviewWord[] =>
  answers.flatMap((answer, i) => {
    const { word } = at(questions, i)
    // With help it was neither known nor missed.
    return answer === 'helped' ? [] : [{ word, typed: word, misses: answer === 'shown' ? 1 : 0, wpm: 0 }]
  })
