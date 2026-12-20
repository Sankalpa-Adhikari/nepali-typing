import { tidyJoiners } from '../nepali/normalize'
import { type CustomText, nameFrom, partSizes, pickText, tidyText } from '../test/texts'
import { createStore, isRecord } from './store'
import { at } from '../util'

/** The single text kept before there could be several. */
const oldTextStore = createStore('custom-text', (raw) => (typeof raw === 'string' ? raw : ''))

/** Turns that text into one of several, with a fixed id so that it's only ever there once. */
export function fromOldText(old: string): CustomText[] {
  const text = tidyJoiners(old)
  return text.trim() ? [{ id: 'first', name: nameFrom(text), text, partSize: 0, position: 0, usedAt: 0 }] : []
}

export const textsStore = createStore<CustomText[]>('texts', (raw) =>
  Array.isArray(raw)
    ? raw
        .filter(
          (t) =>
            isRecord(t) &&
            typeof t.id === 'string' &&
            typeof t.name === 'string' &&
            typeof t.text === 'string' &&
            tidyJoiners(t.text).trim() !== '',
        )
        .map((t) => ({
          id: t.id,
          name: t.name,
          text: t.text,
          partSize: partSizes.find((s) => s === t.partSize) ?? 0,
          position: Number.isInteger(t.position) && t.position > 0 ? t.position : 0,
          usedAt: Number.isFinite(t.usedAt) ? t.usedAt : 0,
        }))
        .map(tidyText)
    : fromOldText(oldTextStore.get()),
)

export const findText = (id: string | null) => pickText(textsStore.get(), id)

/** Starts with a letter, so that a URL doesn't take it for a number. */
export const newTextId = () =>
  `t${at(crypto.getRandomValues(new Uint32Array(1)), 0).toString(36)}${Date.now().toString(36)}`

/** Adds a text, or replaces the one with its id. Changes nothing and returns false if the browser has no room for it. */
export function saveText(text: CustomText): boolean {
  const old = textsStore.get()
  const kept = textsStore.set(
    old.some((t) => t.id === text.id) ? old.map((t) => (t.id === text.id ? text : t)) : [...old, text],
  )
  if (!kept) textsStore.set(old)
  return kept
}

/** False if the browser couldn't keep it. */
export function updateText(id: string, change: Partial<CustomText>): boolean {
  return textsStore.set(textsStore.get().map((t) => (t.id === id ? { ...t, ...change } : t)))
}

export const deleteText = (id: string) => textsStore.set(textsStore.get().filter((t) => t.id !== id))
