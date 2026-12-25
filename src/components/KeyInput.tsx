import * as stylex from '@stylexjs/stylex'
import { type KeyboardEvent, type RefObject, useEffect, useState } from 'react'
import { bringsFocusBack, createKeyReader, readText } from '../test/key-reader'
import { font } from '../tokens.stylex'

type Props = {
  inputRef: RefObject<HTMLTextAreaElement | null>
  label: string
  /** The app's own keyboard is showing, so a touch device doesn't need its own as well. */
  hasKeyboard: boolean
  /** Refuse a key pressed with the Shift on its own side. */
  oppositeShift: boolean
  focused: boolean
  onFocusChange: (focused: boolean) => void
  /** The Shift to hold instead, when a key was refused; undefined once something else is pressed. */
  onWrongShift?: (side: 'left' | 'right' | undefined) => void
  onPress: (char: string) => void
  onBackspace: (wholeWord: boolean) => void
  onRestart: () => void
}

/**
 * Takes the typing for whatever is drawn below it: put it in a box with `position: relative`.
 * It's an invisible text field that never holds any text.
 */
export function KeyInput({
  inputRef,
  label,
  hasKeyboard,
  oppositeShift,
  focused,
  onFocusChange,
  onWrongShift,
  onPress,
  onBackspace,
  onRestart,
}: Props) {
  const [keys] = useState(createKeyReader)

  // After a click elsewhere, any key brings the focus back.
  useEffect(() => {
    if (focused) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!bringsFocusBack(event) || document.activeElement !== document.body) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focused, inputRef])

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const meaning = keys.down(event, { composing: event.nativeEvent.isComposing, oppositeShift })
    if (meaning.type === 'leave') return
    if (meaning.type !== 'restart') event.preventDefault()
    if (meaning.type === 'ignore') return
    onWrongShift?.(meaning.type === 'wrongShift' ? meaning.side : undefined)
    if (meaning.type === 'restart') onRestart()
    if (meaning.type === 'backspace') onBackspace(meaning.wholeWord)
    if (meaning.type === 'press') for (const char of meaning.char) onPress(char)
  }

  function takeText(input: HTMLTextAreaElement) {
    const text = input.value
    input.value = ''
    for (const char of readText(text)) onPress(char)
  }

  return (
    <textarea
      ref={inputRef}
      autoFocus
      aria-label={label}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      rows={1}
      inputMode={hasKeyboard ? 'none' : 'text'}
      onFocus={() => onFocusChange(true)}
      onBlur={() => {
        onFocusChange(false)
        keys.lostFocus()
        onWrongShift?.(undefined)
      }}
      onKeyDown={onKeyDown}
      onKeyUp={(event) => keys.up(event)}
      onPaste={(event) => event.preventDefault()}
      onInput={(event) => {
        if (!(event.nativeEvent as InputEvent).isComposing) takeText(event.currentTarget)
      }}
      onCompositionEnd={(event) => takeText(event.currentTarget)}
      {...stylex.props(styles.input)}
    />
  )
}

const styles = stylex.create({
  // Laid over the words, so that clicking them focuses it.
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
})
