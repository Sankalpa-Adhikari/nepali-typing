import { useEffect, useSyncExternalStore } from 'react'

// While you type, everything except the words fades out, including the page header, which
// lives outside the test, and the mouse pointer. Moving the mouse brings it all back.
let active = false
const listeners = new Set<() => void>()

function set(value: boolean) {
  if (active === value) return
  active = value
  // Hides the pointer, in index.css.
  document.documentElement.toggleAttribute('data-focus-mode', value)
  listeners.forEach((l) => l())
}

export function useFocusMode(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => active,
  )
}

/** Mouse movements up to this many pixels are taken for a shaking desk. */
const SHAKE = 3

/** Turns focus mode on while `on` is true and the component is mounted, except after the mouse moved. */
export function useSetFocusMode(on: boolean) {
  useEffect(() => {
    if (!on) return
    set(true)
    const onMove = (event: MouseEvent) => {
      if (Math.abs(event.movementX) > SHAKE || Math.abs(event.movementY) > SHAKE) set(false)
    }
    const onKey = () => set(true)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('keydown', onKey)
      set(false)
    }
  }, [on])
}
