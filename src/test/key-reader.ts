import { charForKey, charForText, isDevanagari, isWrongShift, shiftSide } from '../nepali/layout'

// What each key means to a typing test. The order of the rules matters, so they all live here.

/** The parts of a keyboard event that matter. */
export type KeyPress = Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey' | 'repeat'>

export type KeyMeaning =
  /** Usually one character, but a few keys make several. */
  | { type: 'press'; char: string }
  | { type: 'backspace'; wholeWord: boolean }
  | { type: 'restart' }
  /** Refused, with the Shift to hold instead. */
  | { type: 'wrongShift'; side: 'left' | 'right' }
  /** Does nothing, and the browser shouldn't act on it either. */
  | { type: 'ignore' }
  /** For the browser or an input method. Any text it makes comes back through `readText`. */
  | { type: 'leave' }

/** Reads the keys of one typing area. It remembers which Shift keys are down, so it has to see every key. */
export function createKeyReader() {
  /** Which Shift keys are down, by their code. */
  const shifts = new Set<string>()

  return {
    /** `composing`: an input method is in the middle of a word. */
    down(event: KeyPress, { composing, oppositeShift }: { composing: boolean; oppositeShift: boolean }): KeyMeaning {
      if (event.key === 'Shift') shifts.add(event.code)
      // A Shift released while another window had the focus.
      else if (!event.shiftKey) shifts.clear()
      // An input method or touch keyboard is at work. First, because Esc and Backspace are then for its unfinished word.
      if (composing || event.key === 'Process' || event.key === 'Unidentified') return { type: 'leave' }
      const modified = event.ctrlKey || event.altKey || event.metaKey
      if (event.key === 'Escape') return { type: 'restart' }
      if (event.key === 'Backspace') return { type: 'backspace', wholeWord: modified }
      const held = { shift: event.shiftKey, ctrl: event.ctrlKey, alt: event.altKey }
      // Ctrl and AltGr type a few characters. Everything else with them is a shortcut.
      if (modified && (event.metaKey || charForKey(event.code, held) === undefined)) return { type: 'leave' }
      if (event.key === 'Enter') return { type: 'ignore' }
      const char =
        event.key === ' ' ? ' ' : !modified && isDevanagari(event.key) ? event.key : charForKey(event.code, held)
      if (char === undefined) return { type: 'leave' }
      if (event.repeat) return { type: 'ignore' }
      if (oppositeShift && char !== ' ' && isWrongShift(event.code, shifts)) {
        return { type: 'wrongShift', side: shiftSide(event.code) }
      }
      return { type: 'press', char }
    },

    up(event: Pick<KeyPress, 'key' | 'code'>) {
      if (event.key === 'Shift') shifts.delete(event.code)
    },

    /** Keys released from now on won't be seen. */
    lostFocus() {
      shifts.clear()
    },
  }
}

/** The characters to press for text that didn't come from a key, as touch keyboards and input methods send it. */
export function readText(text: string): string[] {
  return [...text].map(charForText)
}

/** Whether a key pressed while nothing has the focus gives it back to the typing area. */
export function bringsFocusBack(event: KeyPress): boolean {
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
}
