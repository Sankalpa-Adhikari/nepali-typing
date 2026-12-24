import { beforeAll, describe, expect, it } from 'vitest'
import { untypeable } from './layout'
import { findMeaning, findPhrases, loadMeanings, loadPhrases, type Meanings, type Phrases } from './meanings'
import { bareWord } from './normalize'
import { words } from './words'

let meanings: Meanings
let phrases: Phrases
beforeAll(async () => {
  meanings = await loadMeanings()
  phrases = await loadPhrases()
})

describe('the dictionary', () => {
  it('explains almost every word we have, and no others', () => {
    const known = new Set(words)
    expect(Object.keys(meanings).filter((word) => !known.has(word))).toEqual([])
    expect(Object.keys(meanings).length / known.size).toBeGreaterThan(0.97)
    for (const senses of Object.values(meanings)) {
      expect(senses.length).toBeGreaterThan(0)
      expect(senses.join('')).not.toMatch(/^हे\./)
    }
  })

  it('has the main sense first', () => {
    const main = (word: string) => meanings[word]?.[0]
    expect(main('पानी')).toContain('तिर्खा')
    expect(main('घर')).toContain('मानिस बस्ने ठाउँ')
    expect(main('नेपाल')).toContain('सगरमाथा')
  })

  it('has phrases that can be typed', () => {
    expect(Object.keys(phrases).length).toBeGreaterThan(2000)
    expect(untypeable(Object.keys(phrases).join(' '))).toEqual([])
  })
})

describe('findMeaning', () => {
  it.each([
    ['घर', 'घर'],
    ['"घर",', 'घर'],
    ['घर।', 'घर'],
    ['घरहरूको', 'घर'],
    ['गर्छ', 'गर्नु'],
    ['गर्‍यो', 'गर्नु'],
    ['गरेको', 'गर्नु'],
    ['भन्छ', 'भन्नु'],
    ['जान्छ', 'जानु'],
    ['आउँछ', 'आउनु'],
    ['आयो', 'आउनु'],
  ])('finds %s under %s', (text, entry) => expect(findMeaning(meanings, text)?.entry).toBe(entry))

  it('finds nothing for digits, made-up words or names of objects', () => {
    for (const text of ['१२', 'ककनम', 'constructor', '']) expect(findMeaning(meanings, text)).toBeUndefined()
  })
})

it('finds the phrases in a text, the longest first and each once', () => {
  const list = { 'हात हाल्नु': 'a', 'आँखा खुल्नु': 'b', 'घैँटामा घाम लाग्नु': 'c', 'घाम लाग्नु': 'd' }
  const text = 'हात हाल्नु, "आँखा खुल्नु" घर घैँटामा घाम लाग्नु। हात हाल्नु आँखा'.split(' ')
  expect(findPhrases(list, text).map(({ meaning }) => meaning)).toEqual(['a', 'b', 'c'])
})

it('strips the punctuation around a word, but nothing inside it', () => {
  expect(['"घर"।', 'छन्', '(राम-राम)', '।', 'भयो?'].map(bareWord)).toEqual(['घर', 'छन्', 'राम-राम', '', 'भयो'])
})
