import { useEffect, useEffectEvent, useReducer } from 'react'
import { createTest, reduce, type TestState } from './engine'
import type { Run } from './run'

/** In a timed test, top the words up when fewer than this many are left. */
const MIN_AHEAD = 60

/** The state and the clock of a run. Mount it with a new `key` for another run. */
export function useTypingTest(run: Run, onDone: (state: TestState) => void) {
  const { config } = run
  const endless = config.mode === 'time'
  const limit = config.mode === 'time' || config.mode === 'document' ? config.amount : undefined
  const [state, dispatch] = useReducer(reduce, undefined, () => createTest(run.words(), endless, run.rule))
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
    if (needsWords) dispatch({ type: 'addWords', words: run.moreWords() })
  }, [needsWords, run])

  const finished = useEffectEvent(() => onDone(state))
  useEffect(() => {
    if (status === 'done') finished()
  }, [status])

  const restart = () => dispatch({ type: 'restart', words: run.words(), endless })

  return {
    state,
    /** Types one character; any whitespace is the space bar. */
    press: (char: string) => {
      const now = performance.now()
      dispatch(/\s/.test(char) ? { type: 'space', now } : { type: 'insert', char, now })
    },
    backspace: (wholeWord = false) => dispatch({ type: wholeWord ? 'deleteWord' : 'backspace' }),
    restart,
    /** Starts over with the same words. Where a restart has them too, it's the same thing, and still counts. */
    repeat: () => (run.newWords ? dispatch({ type: 'repeat' }) : restart()),
  }
}
