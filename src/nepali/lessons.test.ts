import { describe, expect, it } from 'vitest'
import { makeConfig, parseConfig, toSearch } from '../test/config'
import { isJoiner, keycap, untypeable } from './layout'
import { lessons, lessonText, lessonWords, taughtChars, units } from './lessons'
import { splitClusters } from './clusters'
import { words } from './words'
import { at } from '../util'

describe('lessons', () => {
  it('have unique ids and never teach a character twice', () => {
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length)
    const chars = lessons.flatMap((l) => [...l.chars])
    expect(new Set(chars).size).toBe(chars.length)
  })

  it('are each in one unit, in the same order', () => {
    expect(units.flatMap((unit) => unit.lessons)).toEqual(lessons)
    expect(units.map((unit) => unit.lessons.length)).toEqual([20, 7, 4, 7, 10, 36])
  })

  it('build patterns only from characters taught by then', () => {
    lessons.forEach((lesson, i) => {
      const known = new Set(lessons.slice(0, i + 1).flatMap((l) => [...l.chars]))
      for (const char of (lesson.patterns ?? []).join('')) expect(known.has(char), `${lesson.id}: ${char}`).toBe(true)
    })
  })

  it.each(lessons.map((l) => [l.id, l] as const))(
    '%s: text uses only taught characters and covers the new ones',
    (_, lesson) => {
      const taught = taughtChars(lesson)
      for (let i = 0; i < 50; i++) {
        const text = lessonText(lesson)
        const all = text.join(' ')
        expect(text).toHaveLength(24)
        expect(untypeable(all)).toEqual([])
        for (const char of all.replaceAll(' ', '')) expect(taught.has(char), `${char} in ${all}`).toBe(true)
        for (const target of lesson.alphabet ?? lesson.patterns ?? lesson.chars)
          if (!isJoiner(target)) expect(all, target).toContain(target)
        // No sign without a letter to sit on.
        for (const word of text)
          for (const cluster of splitClusters(word)) expect(keycap(at(cluster, 0)), word).toBe(cluster[0])
      }
    },
  )

  // With these seeds, a drill for the letter comes out rude or the same as the one before, and is made again.
  it.each([
    ['breathy-2', 'ठ', 1926],
    ['breathy-2', 'ढ', 2969],
    ['nasal', 'ञ', 5306],
  ])('%s: keeps %s when its drill is thrown out', (id, char, seed) => {
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    expect(
      lessonText(
        lessons.find((l) => l.id === id)!,
        random,
      ).join(' '),
    ).toContain(char)
  })

  it('have real words to type, and together cover the whole word list', () => {
    for (const lesson of lessons) expect(lessonWords(lesson).length, lesson.id).toBeGreaterThanOrEqual(8)
    const all = taughtChars(at(lessons, lessons.length - 1))
    expect(words.filter((word) => [...word].some((c) => !all.has(c)))).toEqual([])
  })

  it('go through every vowel, consonant and sign of the alphabet, each row in order', () => {
    const rows = lessons.flatMap((l) => (l.alphabet ? [l.alphabet] : []))
    const all = rows.flat().join('')
    for (const char of 'अआइईउऊऋएऐओऔकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहािीुूृेैोौँंः') expect(all, char).toContain(char)
    for (const lesson of lessons)
      if (lesson.alphabet) expect(lessonText(lesson).slice(0, lesson.alphabet.length)).toEqual(lesson.alphabet)
  })

  it('drill the vowel signs on other letters than क', () => {
    const signs = lessons.find((l) => l.id === 'alphabet-signs')!
    for (let i = 0; i < 50; i++)
      for (const drill of lessonText(signs).slice(signs.alphabet!.length, 20))
        expect(drill).toMatch(/[\u0901-\u0903\u093e-\u094c]/)
  })

  it('of real words only have enough not to repeat, all from the word list', () => {
    const known = new Set(words)
    for (const lesson of lessons.filter((l) => l.only)) {
      const list = lessonWords(lesson)
      expect(new Set(list).size, lesson.id).toBe(list.length)
      expect(list.length, lesson.id).toBeGreaterThanOrEqual(24)
      expect(list.filter((word) => !known.has(word))).toEqual([])
    }
  })

  it('are reachable by URL', () => {
    const config = makeConfig('lesson', 'halant', { punctuation: false, numbers: false })
    expect(parseConfig(toSearch(config))).toEqual(config)
    expect(parseConfig({ mode: 'lesson', amount: 'nope' })?.amount).toBe('first-keys')
  })
})
