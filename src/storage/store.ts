import { useSyncExternalStore } from 'react'

const PREFIX = 'nepali-typing:v1:'

export type Store<T> = {
  get: () => T
  /**
   * False if the browser couldn't keep it. It's then tried again whenever something else is
   * saved, as there may be room by then, and otherwise lasts until the page closes.
   */
  set: (value: T) => boolean
  parse: (raw: unknown) => T
  subscribe: (listener: () => void) => () => void
}

/** How to write each value that the browser couldn't keep, by key. */
const unsaved = new Map<string, () => boolean>()
const retryUnsaved = () => [...unsaved.values()].forEach((write) => write())

/** Whether everything in the stores would still be there after closing the page. */
export const allKept = () => unsaved.size === 0

/**
 * A value kept in localStorage. `parse` turns whatever is stored (nothing, or data
 * from an older version) into a valid value, so a corrupt entry can't break the app.
 */
export function createStore<T>(name: string, parse: (raw: unknown) => T): Store<T> {
  const key = PREFIX + name
  const listeners = new Set<() => void>()
  const read = (json: string | null): T => {
    try {
      return parse(json === null ? undefined : JSON.parse(json))
    } catch {
      return parse(undefined)
    }
  }
  const load = () => {
    try {
      return read(localStorage.getItem(key))
    } catch {
      return parse(undefined) // storage is blocked
    }
  }

  let current = load()

  const write = () => {
    try {
      localStorage.setItem(key, JSON.stringify(current))
      unsaved.delete(key)
      return true
    } catch {
      unsaved.set(key, write) // full or blocked
      return false
    }
  }

  // Another tab changed it: take its value, so this tab doesn't later write over it.
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return
    current = read(event.newValue)
    unsaved.delete(key)
    retryUnsaved()
    listeners.forEach((l) => l())
  })

  return {
    parse,
    get: () => current,
    set(value) {
      current = value
      const kept = write()
      if (kept) retryUnsaved()
      listeners.forEach((l) => l())
      return kept
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get)
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
