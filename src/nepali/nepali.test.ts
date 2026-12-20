import { describe, expect, it } from 'vitest'
import { splitClusters } from './clusters'
import { randomWords, toNepaliDigits } from './generate'
import { charForKey, charForText, isJoiner, isWrongShift, keycap, rows, strokeForChar, untypeable, ZWJ } from './layout'
import { normalizeNepali } from './normalize'
import { quotes } from './quotes'
import { words, wordsByLevel } from './words'
import { at } from '../util'

describe('layout', () => {
  it('maps keys the way the Romanized layout does', () => {
    const typed = (keys: [string, boolean][]) => keys.map(([code, shift]) => charForKey(code, shift)).join('')
    const k = (code: string): [string, boolean] => [code, false]
    expect(typed([k('KeyN'), k('KeyM'), k('KeyS'), k('Slash'), k('KeyT'), k('KeyE')])).toBe('नमस्ते')
    expect(charForKey('KeyN', true)).toBe('ण')
    expect(charForKey('Period', false)).toBe('।')
    expect(charForKey('Enter', false)).toBeUndefined()
  })

  it('has 47 keys, and every character leads back to a key that makes it', () => {
    const keys = rows.flat()
    expect(keys).toHaveLength(47)
    for (const char of keys.flatMap((key) => [key.base, key.shift])) {
      const stroke = strokeForChar(char)!
      expect(charForKey(stroke.key.code, stroke.shift)).toBe(char)
    }
  })

  it('wants Shift from the other hand', () => {
    const left = new Set(['ShiftLeft'])
    expect(isWrongShift('KeyA', left)).toBe(true)
    expect(isWrongShift('KeyN', left)).toBe(false)
    expect(isWrongShift('KeyB', left)).toBe(false)
    expect(isWrongShift('KeyA', new Set(['ShiftLeft', 'ShiftRight']))).toBe(false)
    expect(isWrongShift('KeyA', new Set())).toBe(false)
  })

  it('maps text from touch keyboards', () => {
    expect([...'nN1क?/'].map(charForText).join('')).toBe('नण१क?्')
  })

  it('reports characters it cannot type', () => {
    expect(untypeable('नमस्ते, संसार। १२\nठीक छ?')).toEqual([])
    expect(untypeable('नेपाल abba 🙂')).toEqual(['a', 'b', '🙂'])
  })

  it('shows signs on a dotted circle', () => {
    expect(keycap('ि')).toBe('◌ि')
    expect(keycap('क')).toBe('क')
    expect(keycap(ZWJ)).toBe('ZWJ')
  })
})

describe('splitClusters', () => {
  it.each([
    ['नमस्ते', ['न', 'म', 'स्ते']],
    ['क्षेत्र', ['क्षे', 'त्र']],
    ['विद्यार्थी', ['वि', 'द्या', 'र्थी']],
    ['गर्‍यो', ['ग', 'र्‍यो']],
    ['काठमाडौँ', ['का', 'ठ', 'मा', 'डौँ']],
    ['आउँछन्।', ['आ', 'उँ', 'छ', 'न्', '।']],
    ['दुःख', ['दुः', 'ख']],
    ['"ए"', ['"', 'ए', '"']],
    ['ाक', ['ा', 'क']],
  ])('%s', (text, clusters) => expect(splitClusters(text)).toEqual(clusters))

  it('never loses a character', () => {
    for (const text of [...words, ...Object.values(quotes).flat()]) expect(splitClusters(text).join('')).toBe(text)
  })
})

describe('content', () => {
  const allQuotes = Object.values(quotes).flat()

  it('is typeable and NFC-normalised', () => {
    for (const text of [...words, ...allQuotes]) {
      expect(untypeable(text), text).toEqual([])
      expect(text.normalize('NFC')).toBe(text)
    }
  })

  it('has no duplicates', () => {
    expect(words.filter((word, i) => words.indexOf(word) !== i)).toEqual([])
    expect(new Set(allQuotes).size).toBe(allQuotes.length)
  })

  it('has enough hard words, and only words with several joined letters', () => {
    const { hard } = wordsByLevel
    expect(hard.length).toBeGreaterThan(100)
    for (const word of ['राष्ट्र', 'स्वास्थ्य', 'अन्तर्राष्ट्रिय']) expect(hard).toContain(word)
    // One pair, a final halant and the dash form of र don't make a word hard.
    for (const word of ['गर्नु', 'गर्नुहोस्', 'गर्\u200dयो', 'नमस्ते']) expect(hard).not.toContain(word)
  })

  it('practises every letter of the layout', () => {
    for (const char of 'अआइईउऊऋएऐओऔकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहािीुूृेैोौंँः')
      expect(words.filter((word) => word.includes(char)).length, char).toBeGreaterThanOrEqual(4)
  })

  it('has no misplaced signs', () => {
    // A cluster that starts with a combining sign means a typo in the source text.
    for (const text of [...words, ...allQuotes])
      for (const cluster of splitClusters(text)) expect(keycap(at(cluster, 0)), text).toBe(cluster[0])
  })

  it('only uses joiners right after a virama', () => {
    for (const text of [...words, ...allQuotes])
      for (let i = 0; i < text.length; i++) if (isJoiner(text[i])) expect(text[i - 1], text).toBe('्')
  })
})

describe('randomWords', () => {
  it('gives the requested count without immediate repeats', () => {
    const list = randomWords(500, { punctuation: false, numbers: false })
    expect(list).toHaveLength(500)
    expect(list.some((word, i) => word === list[i - 1])).toBe(false)
    expect(list.every((word) => wordsByLevel.common.includes(word))).toBe(true)
  })

  it('takes words from the chosen level', () => {
    const list = randomWords(300, { punctuation: false, numbers: false, level: 'hard' })
    expect(list.every((word) => wordsByLevel.hard.includes(word))).toBe(true)
  })

  it('adds numbers and punctuation on request, all typeable', () => {
    const text = randomWords(500, { punctuation: true, numbers: true }).join(' ')
    expect(text).toMatch(/[१-९][०-९]*/)
    expect(text).toMatch(/।/)
    expect(text).toMatch(/[।?!]$/)
    expect(untypeable(text)).toEqual([])
  })

  it('writes Nepali digits', () => expect(toNepaliDigits(2083)).toBe('२०८३'))
})

describe('normalizeNepali', () => {
  it.each([
    ['“नमस्ते” ‘ए’', `"नमस्ते" 'ए'`],
    ['राम – श्याम…', 'राम - श्याम...'],
    ['सन् 2026 हो|', 'सन् २०२६ हो।'],
    ['ग\u0931\u094dयो', 'गर्\u200dयो'],
    ['ग\u0930\u093c\u094dयो', 'गर्\u200dयो'],
    ['नेपाल\u200b\ufeff', 'नेपाल'],
    ['छन्\u200c र\u0941पमान्\u200d\u200c\nठीक\u200c', 'छन् रुपमान्\nठीक'],
    ['गर्\u200d\u200dयो', 'गर्\u200dयो'],
    ['क \u200c ख', 'क  ख'],
  ])('%s', (from, to) => {
    expect(normalizeNepali(from).text).toBe(to)
    expect(untypeable(to)).toEqual([])
  })

  it('leaves typeable text alone and lists each replacement once', () => {
    const fine = 'गर्\u200dयो, "ठीक" १२-१३।'
    expect(normalizeNepali(fine)).toEqual({ text: fine, changes: [] })
    expect(normalizeNepali('“क” ‘ख’ 12').changes).toEqual(['curly quotes become straight', '0-9 become ०-९'])
  })
})
