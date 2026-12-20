import { describe, expect, it } from 'vitest'
import { bestKey, makeConfig, parseConfig, toSearch } from '../test/config'
import { isJoiner, keycap, untypeable } from './layout'
import { lessons, lessonText, lessonWords, taughtChars } from './lessons'
import { splitClusters } from './clusters'
import { words } from './words'
import { at } from '../util'

describe('lessons', () => {
  it('have unique ids and never teach a character twice', () => {
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length)
    const chars = lessons.flatMap((l) => [...l.chars])
    expect(new Set(chars).size).toBe(chars.length)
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
        for (const target of lesson.patterns ?? lesson.chars)
          if (!isJoiner(target)) expect(all, target).toContain(target)
        // No sign without a letter to sit on.
        for (const word of text)
          for (const cluster of splitClusters(word)) expect(keycap(at(cluster, 0)), word).toBe(cluster[0])
      }
    },
  )

  it('have real words to type, and together cover the whole word list', () => {
    for (const lesson of lessons) expect(lessonWords(lesson).length, lesson.id).toBeGreaterThanOrEqual(8)
    const all = taughtChars(at(lessons, lessons.length - 1))
    expect(words.filter((word) => [...word].some((c) => !all.has(c)))).toEqual([])
  })

  it('are reachable by URL, and have no personal bests', () => {
    const config = makeConfig('lesson', 'halant', { punctuation: false, numbers: false })
    expect(parseConfig(toSearch(config))).toEqual(config)
    expect(parseConfig({ mode: 'lesson', amount: 'nope' })?.amount).toBe('first-keys')
    expect(bestKey(config)).toBeUndefined()
  })
})
