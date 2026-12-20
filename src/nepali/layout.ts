// The Nepali Romanized keyboard layout, as shipped with Linux
// (/usr/share/X11/xkb/symbols/np, "basic"). One key press makes one character.

export type Key = {
  /** KeyboardEvent.code: the physical key, whatever layout the OS has active. */
  code: string
  /** What a US keyboard prints on the key. */
  latin: string
  base: string
  shift: string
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
    { code: 'Backquote', latin: '`', base: 'ऽ', shift: '़' },
    { code: 'Digit1', latin: '1', base: '१', shift: '!' },
    { code: 'Digit2', latin: '2', base: '२', shift: '@' },
    { code: 'Digit3', latin: '3', base: '३', shift: '#' },
    { code: 'Digit4', latin: '4', base: '४', shift: '$' },
    { code: 'Digit5', latin: '5', base: '५', shift: '%' },
    { code: 'Digit6', latin: '6', base: '६', shift: '^' },
    { code: 'Digit7', latin: '7', base: '७', shift: '&' },
    { code: 'Digit8', latin: '8', base: '८', shift: '*' },
    { code: 'Digit9', latin: '9', base: '९', shift: '(' },
    { code: 'Digit0', latin: '0', base: '०', shift: ')' },
    { code: 'Minus', latin: '-', base: '-', shift: '॒' },
    { code: 'Equal', latin: '=', base: '\u200d', shift: '\u200c' },
  ],
  [
    { code: 'KeyQ', latin: 'q', base: 'ट', shift: 'ठ' },
    { code: 'KeyW', latin: 'w', base: 'ौ', shift: 'औ' },
    { code: 'KeyE', latin: 'e', base: 'े', shift: 'ै' },
    { code: 'KeyR', latin: 'r', base: 'र', shift: 'ृ' },
    { code: 'KeyT', latin: 't', base: 'त', shift: 'थ' },
    { code: 'KeyY', latin: 'y', base: 'य', shift: 'ञ' },
    { code: 'KeyU', latin: 'u', base: 'ु', shift: 'ू' },
    { code: 'KeyI', latin: 'i', base: 'ि', shift: 'ी' },
    { code: 'KeyO', latin: 'o', base: 'ो', shift: 'ओ' },
    { code: 'KeyP', latin: 'p', base: 'प', shift: 'फ' },
    { code: 'BracketLeft', latin: '[', base: 'इ', shift: 'ई' },
    { code: 'BracketRight', latin: ']', base: 'ए', shift: 'ऐ' },
    { code: 'Backslash', latin: '\\', base: 'ॐ', shift: 'ः' },
  ],
  [
    { code: 'KeyA', latin: 'a', base: 'ा', shift: 'आ' },
    { code: 'KeyS', latin: 's', base: 'स', shift: 'श' },
    { code: 'KeyD', latin: 'd', base: 'द', shift: 'ध' },
    { code: 'KeyF', latin: 'f', base: 'उ', shift: 'ऊ' },
    { code: 'KeyG', latin: 'g', base: 'ग', shift: 'घ' },
    { code: 'KeyH', latin: 'h', base: 'ह', shift: 'अ' },
    { code: 'KeyJ', latin: 'j', base: 'ज', shift: 'झ' },
    { code: 'KeyK', latin: 'k', base: 'क', shift: 'ख' },
    { code: 'KeyL', latin: 'l', base: 'ल', shift: '॥' },
    { code: 'Semicolon', latin: ';', base: ';', shift: ':' },
    { code: 'Quote', latin: "'", base: "'", shift: '"' },
  ],
  [
    { code: 'KeyZ', latin: 'z', base: 'ष', shift: 'ऋ' },
    { code: 'KeyX', latin: 'x', base: 'ड', shift: 'ढ' },
    { code: 'KeyC', latin: 'c', base: 'च', shift: 'छ' },
    { code: 'KeyV', latin: 'v', base: 'व', shift: 'ँ' },
    { code: 'KeyB', latin: 'b', base: 'ब', shift: 'भ' },
    { code: 'KeyN', latin: 'n', base: 'न', shift: 'ण' },
    { code: 'KeyM', latin: 'm', base: 'म', shift: 'ं' },
    { code: 'Comma', latin: ',', base: ',', shift: 'ङ' },
    { code: 'Period', latin: '.', base: '।', shift: '.' },
    { code: 'Slash', latin: '/', base: '्', shift: '?' },
  ],
]

export const ZWNJ = '\u200c'
export const ZWJ = '\u200d'

export function isJoiner(char: string | undefined): boolean {
  return char === ZWJ || char === ZWNJ
}

const byCode = new Map(rows.flat().map((key) => [key.code, key]))
const byLatin = new Map(rows.flat().map((key) => [key.latin, key]))

type Stroke = { key: Key; shift: boolean }
const byChar = new Map<string, Stroke>()
for (const key of rows.flat()) {
  byChar.set(key.base, { key, shift: false })
  if (!byChar.has(key.shift)) byChar.set(key.shift, { key, shift: true })
}

/** The character a physical key makes, or undefined for keys outside the layout. */
export function charForKey(code: string, shift: boolean): string | undefined {
  const key = byCode.get(code)
  return key && (shift ? key.shift : key.base)
}

/**
 * The Nepali character for one that arrived as text rather than as a key press, as
 * touch keyboards send it: "n" becomes न and "/" becomes a virama. Nepali stays as it is.
 */
export function charForText(char: string): string {
  const key = byLatin.get(char.toLowerCase())
  return key ? (char === char.toLowerCase() ? key.base : key.shift) : char
}

/** The key (and whether Shift is held) that makes a character. */
export function strokeForChar(char: string): Stroke | undefined {
  return byChar.get(char)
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
