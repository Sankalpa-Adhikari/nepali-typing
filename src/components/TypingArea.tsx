import * as stylex from '@stylexjs/stylex'
import { MousePointerClick } from 'lucide-react'
import { type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { charForKey, charForText, isDevanagari, isWrongShift, shiftSide } from '../nepali/layout'
import type { Settings } from '../storage/settings'
import type { TestState } from '../test/engine'
import { colors, font, media, radius } from '../tokens.stylex'
import { caretPosition } from './caret-position'
import { PaceCaret } from './PaceCaret'
import { Word } from './Word'
import { at } from '../util'

type Props = {
  state: TestState
  settings: Settings
  /** The speed of a second caret to race, if any. */
  pace: number | undefined
  inputRef: RefObject<HTMLTextAreaElement | null>
  onPress: (char: string) => void
  onBackspace: (wholeWord: boolean) => void
  onRestart: () => void
}

const SIZES = { small: 26, medium: 34, large: 44 }
/** Devanagari stacks signs above and below the line, so it needs more height than Latin. */
const LINE_HEIGHT = 1.8
/** Typos are written below the line. */
const LINE_HEIGHT_TYPOS = 2.1
const LINES = 3

export function TypingArea({ state, settings, pace, inputRef, onPress, onBackspace, onRestart }: Props) {
  const [focused, setFocused] = useState(false)
  /** Which Shift keys are down, by their code. */
  const shifts = useRef(new Set<string>())
  const [wrongShift, setWrongShift] = useState<'left' | 'right'>()
  const wordsRef = useRef<HTMLDivElement>(null)
  const fontSize = SIZES[settings.fontSize]
  const line = Math.round(fontSize * (settings.showTypos ? LINE_HEIGHT_TYPOS : LINE_HEIGHT))
  const caret = useCaret(wordsRef, state, line)
  const current = state.typed.length - 1

  // After a click elsewhere, any key brings the focus back.
  useEffect(() => {
    if (focused) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      const plain = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
      if (!plain || document.activeElement !== document.body) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focused, inputRef])

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Shift') shifts.current.add(event.code)
    // A Shift released while another window had the focus.
    else if (!event.shiftKey) shifts.current.clear()
    if (event.key === 'Escape') return onRestart()
    if (event.key === 'Backspace') {
      event.preventDefault()
      return onBackspace(event.ctrlKey || event.altKey || event.metaKey)
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // An input method or touch keyboard is at work: its text arrives in takeText().
    if (event.nativeEvent.isComposing || event.key === 'Process' || event.key === 'Unidentified') return
    if (event.key === 'Enter') return event.preventDefault()
    const char = event.key === ' ' ? ' ' : isDevanagari(event.key) ? event.key : charForKey(event.code, event.shiftKey)
    if (char === undefined) return
    event.preventDefault()
    if (event.repeat) return
    const refused = settings.oppositeShift && char !== ' ' && isWrongShift(event.code, shifts.current)
    setWrongShift(refused ? shiftSide(event.code) : undefined)
    if (!refused) onPress(char)
  }

  function takeText(input: HTMLTextAreaElement) {
    const text = input.value
    input.value = ''
    for (const char of text) onPress(charForText(char))
  }

  return (
    <div {...stylex.props(styles.area)}>
      <div {...stylex.props(styles.viewport(line * LINES), !focused && styles.blurred)}>
        <div
          ref={wordsRef}
          lang="ne"
          {...stylex.props(styles.words(fontSize, line, -caret.scroll), settings.smoothCaret && styles.smooth)}
        >
          {state.words.map((word, i) => (
            <Word
              key={i}
              word={word}
              typed={i === current ? state.typed[i] + state.rejected : state.typed[i]}
              current={i === current}
              showTypos={settings.showTypos}
            />
          ))}
          {pace !== undefined && state.status === 'running' && (
            <PaceCaret
              key={state.startedAt}
              wpm={pace}
              words={state.words}
              wordsRef={wordsRef}
              startedAt={state.startedAt}
              line={line}
              height={fontSize * 1.3}
              smooth={settings.smoothCaret}
            />
          )}
          <span
            {...stylex.props(
              styles.caret(caret.x, caret.y + (line - fontSize * 1.3) / 2, fontSize * 1.3),
              settings.smoothCaret && styles.smooth,
              state.status === 'idle' && styles.blinking,
              !focused && styles.hidden,
            )}
          />
        </div>
      </div>
      <textarea
        ref={inputRef}
        autoFocus
        aria-label="Type the words shown here"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        rows={1}
        // With the on-screen keyboard showing, a touch device doesn't need its own as well.
        inputMode={settings.keyboard ? 'none' : 'text'}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          shifts.current.clear()
          setWrongShift(undefined)
        }}
        onKeyDown={onKeyDown}
        onKeyUp={(event) => event.key === 'Shift' && shifts.current.delete(event.code)}
        onPaste={(event) => event.preventDefault()}
        onInput={(event) => {
          if (!(event.nativeEvent as InputEvent).isComposing) takeText(event.currentTarget)
        }}
        onCompositionEnd={(event) => takeText(event.currentTarget)}
        {...stylex.props(styles.input)}
      />
      <div role="status" {...stylex.props(styles.shiftNotice)}>
        {wrongShift && `Hold the ${wrongShift} Shift for that key`}
      </div>
      {!focused && (
        <div {...stylex.props(styles.notice)}>
          <MousePointerClick size={18} aria-hidden /> Click here or press any key to type
        </div>
      )}
    </div>
  )
}

/** Where the caret goes, measured from the drawn text, and how far to scroll to keep it on the second line. */
function useCaret(wordsRef: RefObject<HTMLDivElement | null>, state: TestState, line: number) {
  const [caret, setCaret] = useState({ x: 0, y: 0, scroll: 0 })
  const [layout, setLayout] = useState(0)

  useEffect(() => {
    const remeasure = () => setLayout((n) => n + 1)
    const observer = new ResizeObserver(remeasure)
    observer.observe(wordsRef.current!)
    void document.fonts.ready.then(remeasure)
    return () => observer.disconnect()
  }, [wordsRef])

  const index = state.typed.length - 1
  const word = at(state.words, index)
  const typed = at(state.typed, index)

  useLayoutEffect(() => {
    const container = wordsRef.current!
    const { x, y } = caretPosition(container, index, word, typed.length, typed.slice(word.length), line)
    const scroll = Math.max(0, y - line)
    setCaret((c) => (c.x === x && c.y === y && c.scroll === scroll ? c : { x, y, scroll }))
  }, [wordsRef, index, word, typed, line, layout])

  return caret
}

const BLUR_DELAY = '250ms'
const appear = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const blink = stylex.keyframes({ '0%, 45%': { opacity: 1 }, '55%, 100%': { opacity: 0.15 } })

const styles = stylex.create({
  area: { position: 'relative' },
  viewport: (height: number) => ({
    height,
    overflow: 'hidden',
    // Room for signs that stick out at the start of a line.
    paddingInline: 8,
    marginInline: -8,
    transitionProperty: 'opacity, filter',
    transitionDuration: '150ms',
  }),
  // Waits a moment, so that focus passing through doesn't make it flash.
  blurred: { opacity: 0.3, filter: 'blur(4px)', transitionDelay: BLUR_DELAY },
  words: (fontSize: number, line: number, offset: number) => ({
    position: 'relative',
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '0.45em',
    fontSize,
    lineHeight: `${line}px`,
    color: colors.muted,
    transform: `translateY(${offset}px)`,
  }),
  caret: (x: number, y: number, height: number) => ({
    position: 'absolute',
    top: 0,
    left: -1,
    width: 3,
    height,
    borderRadius: 2,
    backgroundColor: colors.accent,
    transform: `translate(${x}px, ${y}px)`,
  }),
  smooth: {
    transitionProperty: 'transform',
    transitionDuration: { default: '90ms', [media.reducedMotion]: '0s' },
    transitionTimingFunction: 'ease-out',
  },
  blinking: {
    animationName: { default: blink, [media.reducedMotion]: 'none' },
    animationDuration: '1.1s',
    animationIterationCount: 'infinite',
  },
  hidden: { opacity: 0, animationName: 'none' },
  // Invisible, but laid over the words so that clicking them focuses it.
  input: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    opacity: 0,
    resize: 'none',
    cursor: 'text',
    fontSize: font.base,
  },
  shiftNotice: {
    position: 'absolute',
    bottom: '100%',
    right: 0,
    paddingBottom: 8,
    fontSize: font.sm,
    color: colors.error,
    pointerEvents: 'none',
  },
  notice: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    animationName: appear,
    animationDuration: '150ms',
    animationDelay: BLUR_DELAY,
    animationFillMode: 'backwards',
    pointerEvents: 'none',
    textAlign: 'center',
    borderRadius: radius.md,
  },
})
