import { beforeAll, describe, expect, it } from 'vitest'
import { gameWords } from '../nepali/game-words'
import { loadMeanings, type Meanings } from '../nepali/meanings'
import otherSpellings from '../nepali/other-spellings.json'
import {
  createGuess,
  guessAccuracy,
  type GuessAction,
  guessedWords,
  guessKinds,
  pickQuestions,
  type Question,
  reduceGuess,
} from './guess'

const questions: Question[] = [
  { word: 'घर', meaning: 'बस्ने ठाउँ' },
  { word: 'पानी', meaning: 'जल', choice: { before: 'पा', options: ['नि', 'नी'], after: '' } },
]
let at = 0
const type = (text: string): GuessAction[] => [...text].map((char) => ({ type: 'press', char, at: (at += 100) }))
const play = (...actions: GuessAction[]) => actions.reduce(reduceGuess, createGuess(questions))

describe('a round', () => {
  it('takes a word as soon as it is right, and goes on with the space bar', () => {
    const solved = play(...type('घर'))
    expect(solved).toMatchObject({ phase: 'solved', answers: ['right'] })
    expect(reduceGuess(solved, type('क')[0]!)).toMatchObject({ typed: 'घर' })
    expect(play(...type('घर '))).toMatchObject({ phase: 'asking', index: 1, typed: '' })
    expect(play(...type('घर पानी '))).toMatchObject({ phase: 'done', answers: ['right', 'right'] })
  })

  it('counts a word with a hint or after a wrong try as helped', () => {
    expect(play({ type: 'hint', at: 1 }, ...type('घर')).answers).toEqual(['helped'])
    expect(play(...type('कर घर')).answers).toEqual(['helped'])
    // The wrong letter, corrected.
    const corrected = play(...type('घर पानि'), { type: 'backspace', wholeWord: false }, ...type('ी'))
    expect(corrected).toMatchObject({ phase: 'solved', answers: ['right', 'helped'] })
  })

  it('has a shown word typed before going on, and brings it back for review', () => {
    const shown = play({ type: 'show', at: 1 })
    expect(shown).toMatchObject({ phase: 'shown', answers: ['shown'] })
    const done = [...type('घर पानी ')].reduce(reduceGuess, shown)
    expect(done).toMatchObject({ phase: 'done', answers: ['shown', 'right'] })
    expect(guessedWords(done).map(({ word, misses }) => [word, misses])).toEqual([
      ['घर', 1],
      ['पानी', 0],
    ])
    expect(guessAccuracy(done)).toBe(50)
  })
})

describe('the questions', () => {
  let meanings: Meanings
  beforeAll(async () => {
    meanings = await loadMeanings()
  })
  const ambiguous = new Set(otherSpellings)

  it.each(guessKinds)('are ten different words that are not given away: %s', (kind) => {
    for (let round = 0; round < 50; round++) {
      const picked = pickQuestions(kind, { words: gameWords, meanings, ambiguous })
      expect(new Set(picked.map((q) => q.word)).size).toBe(10)
      for (const { word, meaning, choice } of picked) {
        expect(meaning).not.toContain(word)
        if (kind === 'spelling') {
          const spellings = choice!.options.map((option) => choice!.before + option + choice!.after)
          expect(spellings).toContain(word)
          expect(new Set(spellings).size).toBe(spellings.length)
        } else expect(choice).toBeUndefined()
      }
    }
  })
})
