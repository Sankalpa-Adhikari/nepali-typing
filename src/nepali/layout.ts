// The Nepali Romanized keyboard layout, as in the "Nepali Unicode Romanized Layout" for
// Windows. Nearly every key press makes one character; a few, such as Shift + 4, make several.

export type Key = {
  /** KeyboardEvent.code: the physical key, whatever layout the OS has active. */
  code: string
  /** What a US keyboard prints on the key. */
  latin: string
  base: string
  shift: string
  /** With Ctrl. Windows also has = on Ctrl + =, but browsers need that one to zoom in. */
  ctrl?: string
  /** With AltGr, which is the same as Ctrl + Alt. */
  altGr?: string
  altGrShift?: string
}

/** The keys held down with another one. */
export type Held = { shift?: boolean; ctrl?: boolean; alt?: boolean }

/** What a key makes with these keys held, if anything. */
export function charOn(key: Key, { shift, ctrl, alt }: Held): string | undefined {
  if (ctrl && alt) return shift ? key.altGrShift : key.altGr
  if (alt) return undefined
  if (ctrl) return shift ? undefined : key.ctrl
  return shift ? key.shift : key.base
}

/** Keys pressed with the left hand. */
const leftHand = new Set(
  'Backquote Digit1 Digit2 Digit3 Digit4 Digit5 KeyQ KeyW KeyE KeyR KeyT KeyA KeyS KeyD KeyF KeyG KeyZ KeyX KeyC KeyV KeyB'.split(
    ' ',
  ),
)

/** The Shift to hold with a key: the one on the other hand's side. */
export function shiftSide(code: string): 'left' | 'right' {
  return leftHand.has(code) ? 'right' : 'left'
}

/** Keys in the middle, which many people reach with either hand. */
const eitherHand = new Set(['Digit6', 'KeyB', 'KeyY'])

/** Whether only the Shift on the key's own side is held. */
export function isWrongShift(code: string, held: ReadonlySet<string>): boolean {
  if (held.size === 0 || eitherHand.has(code)) return false
  return !held.has(shiftSide(code) === 'left' ? 'ShiftLeft' : 'ShiftRight')
}

export const rows: readonly (readonly Key[])[] = [
  [
    { code: 'Backquote', latin: '`', base: '़', shift: 'ऽ', ctrl: '`', altGr: '~' },
    { code: 'Digit1', latin: '1', base: '१', shift: '!', altGr: '!' },
    { code: 'Digit2', latin: '2', base: '२', shift: '@', altGr: 'ऊ' },
    { code: 'Digit3', latin: '3', base: '३', shift: '#', altGr: 'ऐ' },
    { code: 'Digit4', latin: '4', base: '४', shift: 'रु.', altGr: 'ओ' },
    { code: 'Digit5', latin: '5', base: '५', shift: '%' },
    { code: 'Digit6', latin: '6', base: '६', shift: '/', altGr: 'ट्ट' },
    { code: 'Digit7', latin: '7', base: '७', shift: '&', altGrShift: 'ठ्ठ' },
    { code: 'Digit8', latin: '8', base: '८', shift: '*', altGrShift: 'ड्ड' },
    { code: 'Digit9', latin: '9', base: '९', shift: '(' },
    { code: 'Digit0', latin: '0', base: '०', shift: ')' },
    { code: 'Minus', latin: '-', base: '-', shift: '_' },
    { code: 'Equal', latin: '=', base: '\u200d', shift: '\u200c', altGr: '+' },
  ],
  [
    { code: 'KeyQ', latin: 'q', base: 'ट', shift: 'ठ', altGr: 'औ' },
    { code: 'KeyW', latin: 'w', base: 'ौ', shift: 'औ', altGr: 'ऽ' },
    { code: 'KeyE', latin: 'e', base: 'े', shift: 'ै', altGr: 'ॆ', altGrShift: 'झ्' },
    { code: 'KeyR', latin: 'r', base: 'र', shift: 'ृ', altGr: '॓' },
    { code: 'KeyT', latin: 't', base: 'त', shift: 'थ' },
    { code: 'KeyY', latin: 'y', base: 'य', shift: 'ञ', altGr: 'ऌ' },
    { code: 'KeyU', latin: 'u', base: 'ु', shift: 'ू', altGr: '॒' },
    { code: 'KeyI', latin: 'i', base: 'ि', shift: 'ी', altGr: 'ॊ' },
    { code: 'KeyO', latin: 'o', base: 'ो', shift: 'ओ', altGr: 'ई', altGrShift: 'ई' },
    { code: 'KeyP', latin: 'p', base: 'प', shift: 'फ', altGr: 'ऊ', altGrShift: 'ऐ' },
    { code: 'BracketLeft', latin: '[', base: 'इ', shift: 'ई', ctrl: '[', altGr: '{' },
    { code: 'BracketRight', latin: ']', base: 'ए', shift: 'ऐ', ctrl: ']', altGr: '}' },
    { code: 'Backslash', latin: '\\', base: '\\', shift: '|', ctrl: 'ॐ' },
  ],
  [
    { code: 'KeyA', latin: 'a', base: 'ा', shift: 'आ' },
    { code: 'KeyS', latin: 's', base: 'स', shift: 'श', altGr: 'क्र' },
    { code: 'KeyD', latin: 'd', base: 'द', shift: 'ध' },
    { code: 'KeyF', latin: 'f', base: 'उ', shift: 'ऊ', altGrShift: 'द्य' },
    { code: 'KeyG', latin: 'g', base: 'ग', shift: 'घ', altGr: 'ऩ', altGrShift: 'न्न' },
    { code: 'KeyH', latin: 'h', base: 'ह', shift: 'अ', altGr: 'झ' },
    { code: 'KeyJ', latin: 'j', base: 'ज', shift: 'झ' },
    { code: 'KeyK', latin: 'k', base: 'क', shift: 'ख', altGrShift: 'फ' },
    { code: 'KeyL', latin: 'l', base: 'ल', shift: '॥' },
    { code: 'Semicolon', latin: ';', base: ';', shift: 'ः', ctrl: ':' },
    { code: 'Quote', latin: "'", base: "'", shift: '"', ctrl: '\\', altGr: '|' },
  ],
  [
    { code: 'KeyZ', latin: 'z', base: 'ष', shift: 'ऋ' },
    { code: 'KeyX', latin: 'x', base: 'ड', shift: 'ढ', altGr: 'ॠ' },
    { code: 'KeyC', latin: 'c', base: 'च', shift: 'छ', altGr: 'ॐ', altGrShift: 'आ' },
    { code: 'KeyV', latin: 'v', base: 'व', shift: 'ँ', altGr: 'ख़' },
    { code: 'KeyB', latin: 'b', base: 'ब', shift: 'भ', altGr: 'द्म', altGrShift: 'द्व' },
    { code: 'KeyN', latin: 'n', base: 'न', shift: 'ण', altGrShift: 'ॡ' },
    { code: 'KeyM', latin: 'm', base: 'म', shift: 'ं' },
    { code: 'Comma', latin: ',', base: ',', shift: 'ङ', altGr: '<' },
    { code: 'Period', latin: '.', base: '।', shift: '.', altGr: '>', altGrShift: '॥' },
    { code: 'Slash', latin: '/', base: '्', shift: '?', ctrl: '/' },
  ],
]

export const ZWNJ = '\u200c'
export const ZWJ = '\u200d'

export function isJoiner(char: string | undefined): boolean {
  return char === ZWJ || char === ZWNJ
}

const byCode = new Map(rows.flat().map((key) => [key.code, key]))
const byLatin = new Map(rows.flat().map((key) => [key.latin, key]))

type Stroke = { key: Key; shift: boolean; ctrl: boolean; alt: boolean }

/** Easiest first: a character on several keys belongs to the first of these that has it. */
const layers = [
  { shift: false, ctrl: false, alt: false },
  { shift: true, ctrl: false, alt: false },
  { shift: false, ctrl: true, alt: false },
  { shift: false, ctrl: true, alt: true },
  { shift: true, ctrl: true, alt: true },
]
const byChar = new Map<string, Stroke>()
for (const held of layers) {
  for (const key of rows.flat()) {
    const char = charOn(key, held)
    if (char !== undefined && !byChar.has(char)) byChar.set(char, { key, ...held })
  }
}

/** What a physical key makes, or undefined for keys outside the layout. */
export function charForKey(code: string, held: Held = {}): string | undefined {
  const key = byCode.get(code)
  return key && charOn(key, held)
}

/**
 * The Nepali character for one that arrived as text rather than as a key press, as
 * touch keyboards send it: "n" becomes न and "/" becomes a virama. Nepali stays as it is.
 */
export function charForText(char: string): string {
  const key = byLatin.get(char.toLowerCase())
  return key ? (char === char.toLowerCase() ? key.base : key.shift) : char
}

/** The key that makes a character, and what to hold with it. */
export function strokeForChar(char: string): Stroke | undefined {
  return byChar.get(char)
}

/** What to press for a character, such as "Shift + N", or undefined if it has no key. */
export function strokeName(char: string, separator = ' + '): string | undefined {
  const stroke = strokeForChar(char)
  if (!stroke) return undefined
  const { key, shift, ctrl, alt } = stroke
  return [ctrl && 'Ctrl', alt && 'Alt', shift && 'Shift', key.latin.toUpperCase()].filter(Boolean).join(separator)
}

/** The distinct characters in a text that the layout has no key for. Whitespace is fine. */
export function untypeable(text: string): string[] {
  return [...new Set(text.normalize('NFC'))].filter((c) => !/\s/.test(c) && !byChar.has(c))
}

const devanagari = /^[\u0900-\u097f\u200c\u200d]$/

/** True when the OS itself already produced Nepali, i.e. a Nepali layout is installed and active. */
export function isDevanagari(char: string): boolean {
  return devanagari.test(char)
}

const combining = /^[\u0900-\u0903\u093a-\u093c\u093e-\u094f\u0951-\u0957\u0962\u0963]$/

/** How a character is drawn on a keycap: signs sit on a dotted circle, joiners get a name. */
export function keycap(char: string): string {
  if (char === ZWJ) return 'ZWJ'
  if (char === ZWNJ) return 'ZWNJ'
  return combining.test(char) ? `\u25cc${char}` : char
}
