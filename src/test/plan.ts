import type { Lesson } from '../nepali/lessons'
import type { TestConfig, TestSearch } from './config'
import { isPassed } from './lesson-progress'

// A short session for each day: what went wrong before, then the keys, then something new.
// This only decides; `planStore` keeps what was done.

const steps = ['review', 'weak', 'lesson'] as const
export type StepId = (typeof steps)[number]
export const isStep = (id: unknown): id is StepId => steps.some((step) => step === id)

export type PlanDay = {
  /** The day it's for, such as "2026-01-31". */
  day: string
  /** It was started from the Practice page, so results lead on to the next step. */
  started: boolean
  done: StepId[]
}

export type Step = { id: StepId; title: string; done: boolean; search: TestSearch }

/** The plan of a day, or a fresh one if it's from an earlier day. */
export const planOf = (plan: PlanDay, today: string): PlanDay =>
  plan.day === today ? plan : { day: today, started: false, done: [] }

/** Leaves out what there is nothing to do for. What was done today stays, to show for it. */
export function planSteps(
  { done }: PlanDay,
  { due, hasKeys, lesson }: { due: number; hasKeys: boolean; lesson: Lesson | undefined },
): Step[] {
  const all: (Omit<Step, 'done'> & { wanted: boolean })[] = [
    { id: 'review', title: 'Review words', wanted: due > 0, search: { mode: 'practice', amount: 'review' } },
    { id: 'weak', title: 'Weak keys', wanted: hasKeys, search: { mode: 'practice', amount: 'weak' } },
    {
      id: 'lesson',
      title: lesson && !done.includes('lesson') ? `Lesson: ${lesson.title}` : 'Lesson',
      wanted: lesson !== undefined,
      search: { mode: 'lesson', amount: lesson?.id },
    },
  ]
  return all
    .filter(({ id, wanted }) => wanted || done.includes(id))
    .map(({ id, title, search }) => ({ id, title, search, done: done.includes(id) }))
}

/** The step that a finished test completes, if any. A lesson has to be passed. */
export function stepOf({ mode, amount }: TestConfig, accuracy: number): StepId | undefined {
  if (mode === 'lesson') return isPassed({ accuracy }) ? 'lesson' : undefined
  if (mode === 'practice' && (amount === 'review' || amount === 'weak')) return amount
  return undefined
}
