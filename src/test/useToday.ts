import { useSyncExternalStore } from 'react'
import { dayKey } from './days'

/** A page can stay open overnight, so it has to notice midnight by itself. */
function everyMinute(check: () => void) {
  const interval = setInterval(check, 60_000)
  return () => clearInterval(interval)
}
const currentDay = () => dayKey(new Date())

/** The current day, such as "2026-01-31". */
export const useToday = () => useSyncExternalStore(everyMinute, currentDay)
