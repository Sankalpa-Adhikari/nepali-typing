import { describe, expect, it } from 'vitest'
import type { ReviewWord } from './review'
import { dueWords, type Reviews, updateReviews } from './schedule'

const day = (n: number) => new Date(2026, 0, n, 12)
const word = (text: string, misses = 0, typed = text): ReviewWord => ({ word: text, typed, misses, wpm: 30 })
const update = (reviews: Reviews, typed: ReviewWord[], n: number) => updateReviews(reviews, typed, day(n), () => true)

describe('updateReviews', () => {
  it('brings a missed word back after 1, 3 and 7 days, and then lets it go', () => {
    let reviews = update({}, [word('घर', 1), word('पानी')], 1)
    expect(reviews).toEqual({ घर: { step: 0, due: '2026-01-02' } })
    reviews = update(reviews, [word('घर')], 2)
    expect(reviews).toEqual({ घर: { step: 1, due: '2026-01-05' } })
    reviews = update(reviews, [word('घर')], 6)
    expect(reviews).toEqual({ घर: { step: 2, due: '2026-01-13' } })
    expect(update(reviews, [word('घर')], 13)).toEqual({})
  })

  it('starts over after another mistake', () => {
    const reviews = { घर: { step: 2, due: '2026-01-13' } }
    expect(update(reviews, [word('घर'), word('घर', 1)], 10)).toEqual({ घर: { step: 0, due: '2026-01-11' } })
  })

  it('takes no notice of a word typed right before it is due', () => {
    const reviews = update({}, [word('घर', 1)], 1)
    expect(update(reviews, [word('घर')], 1)).toEqual(reviews)
  })

  it('finds the word inside punctuation, and leaves out what it does not know', () => {
    const reviews = updateReviews({}, [word('"घर"।', 1), word('कमा', 1), word('१२', 1)], day(1), (w) => w === 'घर')
    expect(Object.keys(reviews)).toEqual(['घर'])
  })

  it('counts a word cut off by the end of the test as neither right nor wrong', () => {
    const reviews = { घर: { step: 0, due: '2026-01-02' } }
    expect(update(reviews, [word('घर', 0, 'घ')], 3)).toEqual(reviews)
  })

  it('keeps up to 500 words, the least known ones first', () => {
    const many = Object.fromEntries(
      Array.from({ length: 500 }, (_, i) => [`w${i}`, { step: i === 7 ? 2 : 0, due: '2026-01-05' }]),
    )
    const reviews = update(many, [word('घर', 1)], 1)
    expect(Object.keys(reviews)).toHaveLength(500)
    expect(reviews).toHaveProperty('घर')
    expect(reviews).not.toHaveProperty('w7')
  })
})

it('lists the words that are due, longest due first', () => {
  const reviews = {
    घर: { step: 0, due: '2026-01-04' },
    पानी: { step: 1, due: '2026-01-02' },
    दिन: { step: 0, due: '2026-01-05' },
  }
  expect(dueWords(reviews, '2026-01-04')).toEqual(['पानी', 'घर'])
})
