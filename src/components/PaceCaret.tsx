import * as stylex from '@stylexjs/stylex'
import { type RefObject, useEffect, useEffectEvent, useState } from 'react'
import { msPerKey, positionAfter } from '../test/pace'
import { colors, media } from '../tokens.stylex'
import { caretPosition } from './caret-position'
import { at } from '../util'

type Props = {
  wpm: number
  words: string[]
  wordsRef: RefObject<HTMLDivElement | null>
  /** When the first key was pressed, by performance.now(). */
  startedAt: number
  line: number
  height: number
  smooth: boolean
}

/** A second, fainter caret that moves at a steady speed. Mount it when the test starts. */
export function PaceCaret({ wpm, words, wordsRef, startedAt, line, height, smooth }: Props) {
  const [caret, setCaret] = useState<{ x: number; y: number; glide: boolean }>()
  const step = msPerKey(wpm)

  const move = useEffectEvent((keys: number) => {
    const { word, chars } = positionAfter(words, keys)
    const { x, y } = caretPosition(wordsRef.current!, word, at(words, word), chars, '', line)
    // Gliding to a new line would cross the words in between.
    setCaret((old) => ({ x, y, glide: old?.y === y }))
  })

  // Each timeout is aimed at an absolute time, so late ones don't add up.
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>
    const next = () => {
      // Your first key starts the clock, so the pace has typed its first key then too.
      const keys = Math.floor((performance.now() - startedAt) / step) + 1
      move(keys)
      timeout = setTimeout(next, startedAt + keys * step - performance.now())
    }
    next()
    return () => clearTimeout(timeout)
  }, [startedAt, step])

  if (!caret) return null
  return (
    <span
      aria-hidden
      data-pace
      {...stylex.props(
        styles.caret(caret.x, caret.y + (line - height) / 2, height),
        smooth && caret.glide && styles.glide(`${Math.round(step)}ms`),
      )}
    />
  )
}

const styles = stylex.create({
  caret: (x: number, y: number, height: number) => ({
    position: 'absolute',
    top: 0,
    left: -1,
    width: 3,
    height,
    borderRadius: 2,
    backgroundColor: colors.foreground,
    opacity: 0.4,
    transform: `translate(${x}px, ${y}px)`,
  }),
  glide: (duration: string) => ({
    transitionProperty: 'transform',
    transitionDuration: { default: duration, [media.reducedMotion]: '0s' },
    transitionTimingFunction: 'linear',
  }),
})
