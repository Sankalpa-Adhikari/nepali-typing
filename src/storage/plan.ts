import type { TestConfig } from '../test/config'
import { dayKey } from '../test/days'
import { firstNotPassed } from '../test/lesson-progress'
import { rankKeys } from '../test/keys'
import { isStep, type PlanDay, planOf, planSteps, type Step, stepOf } from '../test/plan'
import { dueWords } from '../test/schedule'
import { useToday } from '../test/useToday'
import { keyStatsStore, lessonsStore, reviewStore } from './practice'
import { createStore, isRecord, useStore } from './store'

/** What was done of the latest daily plan. */
export const planStore = createStore<PlanDay>('plan', (raw) =>
  isRecord(raw) && typeof raw.day === 'string' && Array.isArray(raw.done)
    ? { day: raw.day, started: raw.started === true, done: raw.done.filter(isStep) }
    : { day: '', started: false, done: [] },
)

export const startPlan = () => planStore.set({ ...planOf(planStore.get(), dayKey(new Date())), started: true })

/** Ticks off the step that a finished test completes. False if the browser couldn't keep it. */
export function markPlan(config: TestConfig, accuracy: number, now: Date): boolean {
  const step = stepOf(config, accuracy)
  const plan = planOf(planStore.get(), dayKey(now))
  return !step || plan.done.includes(step) || planStore.set({ ...plan, done: [...plan.done, step] })
}

/** Today's plan. `next` is missing once everything is done. */
export function usePlan(): { steps: Step[]; next: Step | undefined; started: boolean } {
  const today = useToday()
  const plan = planOf(useStore(planStore), today)
  const steps = planSteps(plan, {
    due: dueWords(useStore(reviewStore), today).length,
    hasKeys: rankKeys(useStore(keyStatsStore)).length > 0,
    lesson: firstNotPassed(useStore(lessonsStore)),
  })
  return { steps, next: steps.find((step) => !step.done), started: plan.started }
}
