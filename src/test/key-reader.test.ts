import { describe, expect, it } from 'vitest'
import { bringsFocusBack, createKeyReader, type KeyPress, readText } from './key-reader'

const key = (key: string, code: string, rest: Partial<KeyPress> = {}): KeyPress => ({
  key,
  code,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
  ...rest,
})
const shifted = (name: string, code: string) => key(name, code, { shiftKey: true })
const shift = (side: 'Left' | 'Right') => shifted('Shift', `Shift${side}`)
const escape = key('Escape', 'Escape')
const backspace = key('Backspace', 'Backspace')

function reader({ oppositeShift = false } = {}) {
  const keys = createKeyReader()
  return {
    ...keys,
    down: (event: KeyPress, composing = false) => keys.down(event, { composing, oppositeShift }),
  }
}

const press = (char: string) => ({ type: 'press', char })
const leave = { type: 'leave' }
const ignore = { type: 'ignore' }

describe('a key', () => {
  it('types the Romanized layout, whatever the system makes of it', () => {
    expect(reader().down(key('n', 'KeyN'))).toEqual(press('न'))
    expect(reader().down(shifted('N', 'KeyN'))).toEqual(press('ण'))
    // Caps Lock is on.
    expect(reader().down(key('N', 'KeyN'))).toEqual(press('न'))
    expect(reader().down(key(' ', 'Space'))).toEqual(press(' '))
  })

  it('types the Nepali of a system that has a Nepali layout', () => {
    expect(reader().down(key('प', 'KeyN'))).toEqual(press('प'))
  })

  it('restarts, or deletes a character or a word', () => {
    expect(reader().down(escape)).toEqual({ type: 'restart' })
    expect(reader().down(backspace)).toEqual({ type: 'backspace', wholeWord: false })
    for (const held of ['ctrlKey', 'altKey', 'metaKey']) {
      expect(reader().down({ ...backspace, [held]: true })).toEqual({ type: 'backspace', wholeWord: true })
    }
  })

  it('keeps deleting while Backspace is held, but types a held letter once', () => {
    expect(reader().down({ ...backspace, repeat: true })).toEqual({ type: 'backspace', wholeWord: false })
    expect(reader().down(key('n', 'KeyN', { repeat: true }))).toEqual(ignore)
  })

  it('is left to the browser as part of a shortcut, even one with a Nepali letter', () => {
    expect(reader().down(key('c', 'KeyC', { ctrlKey: true }))).toEqual(leave)
    expect(reader().down(key('च', 'KeyC', { metaKey: true }))).toEqual(leave)
  })

  it('types the characters on Ctrl and AltGr, some of them several at once', () => {
    expect(reader().down(key(';', 'Semicolon', { ctrlKey: true }))).toEqual(press(':'))
    expect(reader().down(key('s', 'KeyS', { ctrlKey: true, altKey: true }))).toEqual(press('क्र'))
    expect(reader().down(shifted('$', 'Digit4'))).toEqual(press('रु.'))
    expect(reader().down(key('=', 'Equal', { ctrlKey: true }))).toEqual(leave)
    expect(reader().down(key('s', 'KeyS', { altKey: true }))).toEqual(leave)
    expect(reader().down(key(';', 'Semicolon', { ctrlKey: true, metaKey: true }))).toEqual(leave)
  })

  it('is left alone when it has no place in the layout', () => {
    for (const name of ['Tab', 'F5', 'ArrowLeft']) expect(reader().down(key(name, name))).toEqual(leave)
    // Its digit arrives as text.
    expect(reader().down(key('1', 'Numpad1'))).toEqual(leave)
  })

  it('does nothing when it is Enter', () => {
    expect(reader().down(key('Enter', 'Enter'))).toEqual(ignore)
  })

  it('is left to an input method or touch keyboard', () => {
    expect(reader().down(key('n', 'KeyN'), true)).toEqual(leave)
    expect(reader().down(key('Enter', 'Enter'), true)).toEqual(leave)
    expect(reader().down(key('Process', 'KeyN'))).toEqual(leave)
    expect(reader().down(key('Unidentified', ''))).toEqual(leave)
  })

  it('belongs to the unfinished word of an input method, even Esc and Backspace', () => {
    expect(reader().down(escape, true)).toEqual(leave)
    expect(reader().down(backspace, true)).toEqual(leave)
    expect(reader().down({ ...backspace, ctrlKey: true }, true)).toEqual(leave)
  })
})

describe('opposite Shift only', () => {
  const a = shifted('A', 'KeyA')

  it('refuses a key with the Shift on its own side, and names the other', () => {
    const keys = reader({ oppositeShift: true })
    expect(keys.down(shift('Left'))).toEqual(leave)
    expect(keys.down(a)).toEqual({ type: 'wrongShift', side: 'right' })
    keys.up(shift('Left'))
    keys.down(shift('Right'))
    expect(keys.down(a)).toEqual(press('आ'))
    expect(keys.down(shifted('N', 'KeyN'))).toEqual({ type: 'wrongShift', side: 'left' })
  })

  it('takes either Shift when it is off, and always for the space bar', () => {
    const off = reader()
    off.down(shift('Left'))
    expect(off.down(a)).toEqual(press('आ'))
    const on = reader({ oppositeShift: true })
    on.down(shift('Right'))
    expect(on.down(shifted(' ', 'Space'))).toEqual(press(' '))
  })

  it('refuses a held key once', () => {
    const keys = reader({ oppositeShift: true })
    keys.down(shift('Left'))
    expect(keys.down({ ...a, repeat: true })).toEqual(ignore)
  })

  it('forgets a Shift released out of sight', () => {
    const keys = reader({ oppositeShift: true })
    keys.down(shift('Left'))
    keys.lostFocus()
    expect(keys.down(a)).toEqual(press('आ'))

    keys.down(shift('Left'))
    // No Shift with this key, so the left one must be up.
    keys.down(key('n', 'KeyN'))
    keys.down(shift('Right'))
    expect(keys.down(shifted('N', 'KeyN'))).toEqual({ type: 'wrongShift', side: 'left' })
  })
})

it('reads text from touch keyboards as the keys of the layout, and Nepali as it is', () => {
  expect(readText('nN /क')).toEqual(['न', 'ण', ' ', '्', 'क'])
})

it('gives the focus back for a key that types, not for shortcuts or Tab', () => {
  expect(bringsFocusBack(key('n', 'KeyN'))).toBe(true)
  expect(bringsFocusBack(key('r', 'KeyR', { ctrlKey: true }))).toBe(false)
  expect(bringsFocusBack(key('Tab', 'Tab'))).toBe(false)
})
