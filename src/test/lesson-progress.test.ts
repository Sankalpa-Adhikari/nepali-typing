import { describe, expect, it } from 'vitest'
import { lessons } from '../nepali/lessons'
import { at } from '../util'
import { beats, firstNotPassed, isPassed, type LessonProgress, nextLesson, starsOf } from './lesson-progress'

const id = (number: number) => at(lessons, number - 1).id
/** Progress with these lessons passed, by their number. */
const passed = (...numbers: number[]): LessonProgress =>
  Object.fromEntries(numbers.map((n) => [id(n), { accuracy: 95, wpm: 20 }]))
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const numberOf = (lesson: (typeof lessons)[number] | undefined) => lesson && lessons.indexOf(lesson) + 1

describe('a lesson', () => {
  it('is passed from 90% accuracy', () => {
    expect(isPassed({ accuracy: 90 })).toBe(true)
    expect(isPassed({ accuracy: 89.99 })).toBe(false)
    expect(isPassed(undefined)).toBe(false)
  })

  it('has one star when passed, and three from 98%', () => {
    const stars = [undefined, 89.99, 90, 94.99, 95, 97.99, 98, 100].map((a) => starsOf(a ? { accuracy: a } : undefined))
    expect(stars).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
  })

  it('keeps the attempt with the best accuracy, and speed only decides between equals', () => {
    const old = { accuracy: 92, wpm: 20 }
    expect(beats({ accuracy: 80, wpm: 5 }, undefined)).toBe(true)
    expect(beats({ accuracy: 93, wpm: 10 }, old)).toBe(true)
    expect(beats({ accuracy: 91, wpm: 60 }, old)).toBe(false)
    expect(beats({ accuracy: 92, wpm: 21 }, old)).toBe(true)
    expect(beats({ accuracy: 92, wpm: 20 }, old)).toBe(false)
  })
})

describe('the lesson after one that was passed', () => {
  const last = lessons.length

  it.each([
    ['the following one', passed(5), 5, 6],
    ['the first after it that is not passed', passed(3, ...range(4, 8)), 3, 9],
    ['a skipped one, once there are none after it', passed(1, ...range(3, last)), last, 2],
    ['none when all are passed', passed(...range(1, last)), 7, undefined],
  ])('is %s', (_, progress, current, next) => {
    expect(numberOf(nextLesson(progress, id(current)))).toBe(next)
  })

  it('can be one that was tried but not passed', () => {
    const progress = { ...passed(1), [id(2)]: { accuracy: 70, wpm: 30 } }
    expect(numberOf(nextLesson(progress, id(1)))).toBe(2)
  })
})

it('goes on with the first lesson that is not passed', () => {
  expect(numberOf(firstNotPassed({}))).toBe(1)
  expect(numberOf(firstNotPassed(passed(1, 2, 5)))).toBe(3)
  expect(firstNotPassed(passed(...range(1, lessons.length)))).toBeUndefined()
})
