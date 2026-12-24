import { topics } from '../nepali/topics'
import { createStore, isRecord } from './store'

/** Which words fall: common ones, those with your weak keys, or a topic by its id. */
export type FallingPool = 'common' | 'weak' | (string & {})

const isPool = (pool: unknown): pool is FallingPool =>
  pool === 'common' || pool === 'weak' || topics.some(({ id }) => id === pool)

export const fallingStore = createStore<{ best: number; pool: FallingPool }>('falling', (raw) => ({
  best: isRecord(raw) && Number.isInteger(raw.best) ? Math.max(0, raw.best as number) : 0,
  pool: isRecord(raw) && isPool(raw.pool) ? raw.pool : 'common',
}))
