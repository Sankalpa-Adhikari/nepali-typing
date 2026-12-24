import { describe, expect, it } from 'vitest'
import { lessons } from '../nepali/lessons'
import { makeConfig } from './config'
import { type PlanDay, planOf, planSteps, stepOf } from './plan'

const plan = (...done: PlanDay['done']): PlanDay => ({ day: '2026-01-02', started: true, done })
const lesson = lessons[3]
const ids = (steps: ReturnType<typeof planSteps>) => steps.map(({ id, done }) => (done ? `${id} done` : id))
const config = (mode: 'practice' | 'lesson' | 'words', amount?: string) =>
  makeConfig(mode, amount, { punctuation: false, numbers: false })

describe('planSteps', () => {
  it('goes from old mistakes to something new', () => {
    expect(ids(planSteps(plan(), { due: 3, hasKeys: true, lesson }))).toEqual(['review', 'weak', 'lesson'])
  })

  it('leaves out what there is nothing to do for', () => {
    expect(ids(planSteps(plan(), { due: 0, hasKeys: false, lesson }))).toEqual(['lesson'])
    expect(planSteps(plan(), { due: 0, hasKeys: false, lesson: undefined })).toEqual([])
  })

  it('goes on showing what was done, though nothing is left of it', () => {
    const steps = planSteps(plan('review', 'lesson'), { due: 0, hasKeys: true, lesson: undefined })
    expect(ids(steps)).toEqual(['review done', 'weak', 'lesson done'])
  })
})

it('starts afresh each day', () => {
  expect(planOf(plan('weak'), '2026-01-02').done).toEqual(['weak'])
  expect(planOf(plan('weak'), '2026-01-03')).toEqual({ day: '2026-01-03', started: false, done: [] })
})

it('ticks off practice by finishing it, and a lesson by passing it', () => {
  expect(stepOf(config('practice', 'review'), 20)).toBe('review')
  expect(stepOf(config('practice', 'weak'), 20)).toBe('weak')
  expect(stepOf(config('practice', 'missed'), 100)).toBeUndefined()
  expect(stepOf(config('lesson', 'home'), 89)).toBeUndefined()
  expect(stepOf(config('lesson', 'home'), 90)).toBe('lesson')
  expect(stepOf(config('words'), 100)).toBeUndefined()
})
