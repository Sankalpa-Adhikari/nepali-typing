import { describe, expect, it } from 'vitest'
import { type CustomText, currentPart, nameFrom, partStarts, pickText, positionAfterEdit, toDocument } from './texts'

const make = (words: string[], change: Partial<CustomText> = {}): CustomText => ({
  id: 'ta',
  name: 'क',
  text: words.join(' '),
  partSize: 50,
  position: 0,
  usedAt: 1,
  ...change,
})
const plain = (n: number) => Array.from({ length: n }, (_, i) => `श${i}`)

describe('parts of a text', () => {
  it('cover every word once, in order', () => {
    for (const n of [1, 49, 75, 76, 130, 999]) {
      const words = plain(n).map((w, i) => (i % 13 === 12 ? `${w}।` : w))
      let text = make(words)
      const seen: string[] = []
      const { count } = currentPart(text)
      for (let i = 1; i <= count; i++) {
        const part = currentPart(text)
        expect(part.number).toBe(i)
        expect(part.words.length).toBeLessThanOrEqual(75)
        if (count > 1) expect(part.words.length).toBeGreaterThanOrEqual(13)
        seen.push(...part.words)
        text = { ...text, position: part.next }
      }
      expect(seen).toEqual(words)
      expect(text.position).toBe(0)
    }
  })

  it('end with a sentence if one is near', () => {
    const words = plain(200)
    words[55] += '।'
    words[20] += '।'
    expect(partStarts(words, 50).slice(0, 3)).toEqual([0, 56, 106])
    expect(partStarts(words, 0)).toEqual([0])
  })

  it('are exactly as long as asked for, from the place on', () => {
    const words = plain(130).map((w, i) => (i % 13 === 12 ? `${w}।` : w))
    const text = make(words, { position: 56 })
    expect(currentPart(text, 25)).toEqual({ words: words.slice(56, 81), number: 4, count: 6, next: 81 })
    expect(currentPart({ ...text, position: 106 }, 25)).toMatchObject({ number: 6, count: 6, next: 0 })
    expect(currentPart(text, 1000)).toEqual({ words: words.slice(56), number: 2, count: 2, next: 0 })
    expect(currentPart(make(words), 1000)).toMatchObject({ number: 1, count: 1, next: 0 })
  })

  it('keep the place when the part size changes or the end is edited', () => {
    const text = make(plain(400), { position: 100 })
    expect(currentPart({ ...text, partSize: 200 })).toMatchObject({ number: 1, count: 2 })
    expect(currentPart({ ...text, partSize: 100 })).toMatchObject({ number: 2, count: 4 })
    expect(positionAfterEdit(text, `${text.text} नयाँ`)).toBe(100)
    expect(positionAfterEdit(text, `नयाँ ${text.text}`)).toBe(0)
    expect(positionAfterEdit(text, plain(80).join(' '))).toBe(0)
  })
})

it('knows where the paragraphs of a document start', () => {
  expect(toDocument(' एक दुई \r\n\n  तीन\nचार पाँच\n')).toEqual({
    words: ['एक', 'दुई', 'तीन', 'चार', 'पाँच'],
    paragraphs: [0, 2, 3],
  })
})

it('names a text after its first words', () => {
  expect(nameFrom('नमस्ते नेपाल।')).toBe('नमस्ते नेपाल')
  expect(nameFrom('एक दुई तीन चार पाँच छ सात')).toBe('एक दुई तीन चार पाँच')
  expect(nameFrom('।')).toBe('।')
})

it('falls back to the text used last', () => {
  const texts = [make(['क'], { id: 'ta', usedAt: 5 }), make(['ख'], { id: 'tb', usedAt: 9 })]
  expect(pickText(texts, 'ta')?.id).toBe('ta')
  expect(pickText(texts, 'gone')?.id).toBe('tb')
  expect(pickText([], null)).toBeUndefined()
})
