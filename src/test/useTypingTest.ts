import { useEffect, useEffectEvent, useReducer } from 'react'
import { randomWords } from '../nepali/generate'
import { lessonText } from '../nepali/lessons'
import { findLesson, nextQuote, type TestConfig } from './config'
import { keyStatsStore, practiceWordsStore } from '../storage/practice'
import { createTest, type MistakeRule, reduce, type TestState } from './engine'
import { practiseWords, weakKeyWords } from './practice'

/** In a timed test, top the words up when fewer than this many are left. */
const MIN_AHEAD = 60
const BATCH = 100

function makeWords(config: TestConfig, customWords: string[]): string[] {
  switch (config.mode) {
    case 'time':
      return randomWords(BATCH, config)
    case 'words':
      return randomWords(config.amount, config)
    case 'quote':
      return nextQuote(config.amount).split(' ')
    case 'custom':
      return customWords
    case 'lesson':
      return lessonText(findLesson(config.amount))
    case 'practice':
      return config.amount === 'missed' ? practiseWords(practiceWordsStore.get()) : weakKeyWords(keyStatsStore.get())
  }
}

type Options = {
  customWords: string[]
  rule: MistakeRule
  /** Words to type again, instead of new ones. */
  repeat?: string[]
  onDone: (state: TestState) => void
}

/** Runs one typing test. Mount it with a new `key` when the config, text or repeated words change. */
export function useTypingTest(config: TestConfig, { customWords, rule, repeat, onDone }: Options) {
  // A faster repeat of a timed test runs out of old words, and goes on with new ones.
  const firstWords = () => repeat ?? makeWords(config, customWords)
  const endless = config.mode === 'time'
  const limit = config.mode === 'time' ? config.amount : undefined
  const [state, dispatch] = useReducer(reduce, undefined, () => createTest(firstWords(), endless, rule))
  const { status, startedAt } = state

  // The clock: a tick on each full second since the first key. Each timeout is aimed at
  // an absolute time, so late timers don't add up.
  useEffect(() => {
    if (status !== 'running') return
    let second = 1
    let timeout: ReturnType<typeof setTimeout>
    const schedule = () => {
      const due = startedAt + second * 1000
      timeout = setTimeout(() => {
        dispatch({ type: 'tick', now: due })
        if (second === limit) return dispatch({ type: 'finish', now: due })
        second++
        schedule()
      }, due - performance.now())
    }
    schedule()
    return () => clearTimeout(timeout)
  }, [status, startedAt, limit])

  const needsWords = endless && state.words.length - state.typed.length < MIN_AHEAD
  useEffect(() => {
    if (needsWords) dispatch({ type: 'addWords', words: randomWords(BATCH, config) })
  }, [needsWords, config])

  const finished = useEffectEvent(() => onDone(state))
  useEffect(() => {
    if (status === 'done') finished()
  }, [status])

  return {
    state,
    /** Types one character; any whitespace is the space bar. */
    press: (char: string) => {
      const now = performance.now()
      dispatch(/\s/.test(char) ? { type: 'space', now } : { type: 'insert', char, now })
    },
    backspace: (wholeWord = false) => dispatch({ type: wholeWord ? 'deleteWord' : 'backspace' }),
    restart: () => dispatch({ type: 'restart', words: firstWords(), endless }),
  }
}
