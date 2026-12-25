import * as stylex from '@stylexjs/stylex'
import { MousePointerClick } from 'lucide-react'
import { memo, type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Settings } from '../storage/settings'
import type { TestState } from '../test/engine'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { at } from '../util'
import { KeyInput } from './KeyInput'

type Props = {
  state: TestState
  settings: Settings
  /** The number of the word that each paragraph starts with. */
  paragraphs?: readonly number[]
  inputRef: RefObject<HTMLTextAreaElement | null>
  onPress: (char: string) => void
  onBackspace: (wholeWord: boolean) => void
  onRestart: () => void
}

const SIZES = { small: 18, medium: 22, large: 28 }
const LINE_HEIGHT = 1.8
const ONE_PARAGRAPH = [0]

/** The document on one side, and on the other the page it's copied to, which starts out empty. */
export function DocumentArea({
  state,
  settings,
  paragraphs = ONE_PARAGRAPH,
  inputRef,
  onPress,
  onBackspace,
  onRestart,
}: Props) {
  const { words, typed, rejected, status } = state
  const [focused, setFocused] = useState(false)
  const [wrongShift, setWrongShift] = useState<'left' | 'right'>()
  const sourceRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const fontSize = SIZES[settings.fontSize]
  const line = Math.round(fontSize * LINE_HEIGHT)
  const current = typed.length - 1
  const text = typed[current]

  const parts = useMemo(
    () => paragraphs.map((start, i) => ({ start, words: words.slice(start, paragraphs[i + 1]) })),
    [words, paragraphs],
  )

  const { keyboard } = settings
  // Only as a new word starts, so the document can be scrolled to read ahead. Showing the keyboard makes both lower.
  useLayoutEffect(() => keepInView(sourceRef.current!, '[data-current]', line), [current, words, line, keyboard])
  useLayoutEffect(
    () => keepInView(pageRef.current!, '[data-caret]', line),
    [current, text, rejected, words, line, keyboard],
  )

  const paneStyle = [styles.pane(fontSize, line), settings.keyboard ? styles.aboveKeyboard : styles.tall]
  return (
    <div {...stylex.props(styles.sides)}>
      <div
        ref={sourceRef}
        role="region"
        aria-label="Document"
        lang="ne"
        // Clicking or scrolling here shouldn't interrupt the typing.
        onMouseDown={(event) => event.preventDefault()}
        {...stylex.props(paneStyle, styles.source)}
      >
        {parts.map((part) => (
          <SourceParagraph
            key={part.start}
            words={part.words}
            // The same number for all paragraphs that are done, or still to come, so that they aren't drawn again.
            current={Math.max(-1, Math.min(part.words.length, current - part.start))}
          />
        ))}
      </div>
      <div {...stylex.props(styles.side)}>
        <div
          ref={pageRef}
          data-page
          lang="ne"
          {...stylex.props(paneStyle, styles.page, !focused && status === 'running' && styles.blurred)}
        >
          {parts
            .filter(({ start }) => start <= current)
            .map((part) => (
              <p key={part.start} {...stylex.props(styles.paragraph)}>
                {typed.slice(part.start, part.start + part.words.length).map((text, i) => {
                  const isCurrent = part.start + i === current
                  return (
                    <TypedWord
                      key={i}
                      word={at(part.words, i)}
                      typed={text}
                      current={isCurrent}
                      rejected={isCurrent ? rejected : ''}
                      caret={isCurrent && focused}
                    />
                  )
                })}
              </p>
            ))}
        </div>
        <KeyInput
          inputRef={inputRef}
          label="Type the document here"
          hasKeyboard={settings.keyboard}
          oppositeShift={settings.oppositeShift}
          focused={focused}
          onFocusChange={setFocused}
          onWrongShift={setWrongShift}
          onPress={onPress}
          onBackspace={onBackspace}
          onRestart={onRestart}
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
    </div>
  )
}

/** Scrolls a pane if the element isn't in it with a line to spare below. */
function keepInView(pane: HTMLElement, selector: string, line: number) {
  const element = pane.querySelector<HTMLElement>(selector)
  if (!element) return
  const top = element.getBoundingClientRect().top - pane.getBoundingClientRect().top
  if (top < 0 || top + 2 * line > pane.clientHeight) pane.scrollTop += top - line
}

/** `current` is the word being copied, counted from the start of the paragraph. */
const SourceParagraph = memo(function SourceParagraph({ words, current }: { words: string[]; current: number }) {
  return (
    <p {...stylex.props(styles.paragraph)}>
      {words.map((word, i) => (
        <SourceWord key={i} word={word} place={i < current ? 'done' : i === current ? 'current' : 'ahead'} />
      ))}
    </p>
  )
})

const SourceWord = memo(function SourceWord({ word, place }: { word: string; place: 'done' | 'current' | 'ahead' }) {
  return (
    <>
      <span
        data-current={place === 'current' || undefined}
        {...stylex.props(place === 'done' && styles.done, place === 'current' && styles.current)}
      >
        {word}
      </span>{' '}
    </>
  )
})

type TypedWordProps = { word: string; typed: string; current: boolean; rejected: string; caret: boolean }

/** A word as it was typed, right or wrong. The one being typed is only wrong once it can't become right. */
const TypedWord = memo(function TypedWord({ word, typed, current, rejected, caret }: TypedWordProps) {
  const wrong = current ? !word.startsWith(typed) : typed !== word
  return (
    <>
      <span data-caret={current || undefined} {...stylex.props(styles.typed, wrong && styles.wrong)}>
        {typed}
        {rejected.trim() && <span {...stylex.props(styles.wrong)}>{rejected}</span>}
        {current && <span {...stylex.props(styles.caret, !caret && styles.hidden)} />}
      </span>{' '}
    </>
  )
})

const styles = stylex.create({
  sides: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', [media.narrow]: 'minmax(0, 1fr)' },
    gap: { default: space[4], [media.narrow]: space[2] },
  },
  side: { position: 'relative', minWidth: 0 },
  pane: (fontSize: number, line: number) => ({
    paddingBlock: space[3],
    paddingInline: space[5],
    borderRadius: radius.lg,
    fontSize,
    lineHeight: `${line}px`,
    overflowWrap: 'anywhere',
  }),
  // What the rest of the page leaves on a screen, down to a few lines.
  aboveKeyboard: {
    height: { default: 'max(190px, calc(100dvh - 560px))', [media.narrow]: 'max(130px, calc(50dvh - 260px))' },
  },
  tall: { height: { default: 'max(240px, calc(100dvh - 320px))', [media.narrow]: 'max(150px, calc(50dvh - 140px))' } },
  source: { overflowY: 'auto', backgroundColor: colors.surface },
  page: {
    overflow: 'hidden',
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
    transitionProperty: 'opacity',
    transitionDuration: '150ms',
  },
  blurred: { opacity: 0.3 },
  paragraph: { marginTop: 0, marginBottom: space[3] },
  done: { color: colors.muted },
  // The shadow widens the mark without moving the words.
  current: {
    borderRadius: 2,
    backgroundColor: colors.accent,
    color: colors.accentForeground,
    boxShadow: `0 0 0 3px ${colors.accent}`,
  },
  // Keeps the caret on the line of its word.
  typed: { whiteSpace: 'nowrap' },
  // An underline as well as red, so a mistake doesn't depend on telling colors apart.
  wrong: {
    color: colors.error,
    textDecorationLine: 'underline',
    textDecorationThickness: 2,
    textUnderlineOffset: '0.3em',
  },
  caret: {
    display: 'inline-block',
    width: 3,
    height: '1.3em',
    marginRight: -3,
    borderRadius: 2,
    verticalAlign: 'middle',
    backgroundColor: colors.accent,
  },
  hidden: { opacity: 0 },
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
    pointerEvents: 'none',
    textAlign: 'center',
  },
})
