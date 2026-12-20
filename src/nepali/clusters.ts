// Splits Devanagari text into the units that must be drawn as one piece: a consonant
// with everything stacked on or joined to it (स्ते, क्षि, र्‍यो). Drawing the parts
// separately would break the conjunct and misplace its vowel sign.
//
// Intl.Segmenter isn't used because browsers disagree on whether a conjunct is one
// grapheme (it depends on the Unicode version they ship).

const consonant = '[\\u0915-\\u0939\\u0958-\\u095f\\u0978-\\u097f]\\u093c?'
const virama = '\\u094d'
const vowelSigns = '[\\u093a\\u093b\\u093e-\\u094c\\u094e\\u094f\\u0955-\\u0957\\u0962\\u0963]*'
const marks = '[\\u0900-\\u0903\\u0951-\\u0954]*'

const pattern = new RegExp(
  [
    `(?:${consonant}${virama}[\\u200c\\u200d]?)*${consonant}(?:${virama}[\\u200c\\u200d]?)?${vowelSigns}${marks}`,
    `[\\u0904-\\u0914\\u0960\\u0961\\u0972-\\u0977]${marks}`,
    '[\\s\\S]',
  ].join('|'),
  'gu',
)

export function splitClusters(text: string): string[] {
  return text.match(pattern) ?? []
}

/** The same clusters with the position each starts at. */
export function locateClusters(text: string): { text: string; from: number }[] {
  return Array.from(text.matchAll(pattern), (match) => ({ text: match[0], from: match.index }))
}
