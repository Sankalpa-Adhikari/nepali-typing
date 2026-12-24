import { mergeDays } from '../test/days'
import { daysFromResults, daysStore, mergeResults, resultsStore, type Result } from './results'
import { fallingStore } from './falling'
import { keyStatsStore, lessonsStore, reviewStore } from './practice'
import { configStore, settingsStore } from './settings'
import { fromOldText, textsStore } from './texts'
import { isRecord } from './store'

const APP = 'nepali-typing'

export function createBackup(): string {
  return JSON.stringify({
    app: APP,
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: settingsStore.get(),
    config: configStore.get(),
    texts: textsStore.get(),
    keys: keyStatsStore.get(),
    lessons: lessonsStore.get(),
    reviews: reviewStore.get(),
    falling: fallingStore.get(),
    days: daysStore.get(),
    results: resultsStore.get(),
  })
}

/** Saves the backup as a file. */
export function downloadBackup() {
  const url = URL.createObjectURL(new Blob([createBackup()], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `nepali-typing-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export type Backup = { raw: Record<string, unknown>; results: Result[]; newResults: number }

/** Checks a backup file's text without applying it. Undefined if it isn't one of ours. */
export function readBackup(json: string): Backup | undefined {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return undefined
  }
  if (!isRecord(raw) || raw.app !== APP || raw.version !== 1) return undefined
  const results = resultsStore.parse(raw.results)
  const known = new Set(resultsStore.get().map((r) => r.id))
  return { raw, results, newResults: results.filter((r) => !known.has(r.id)).length }
}

/** Adds the backup's results to the history and takes over the rest. False if the browser couldn't keep it all. */
export function applyBackup({ raw, results }: Backup): boolean {
  const kept = [resultsStore.set(mergeResults(resultsStore.get(), results))]
  // A backup from before there were days still has its results.
  const theirs = isRecord(raw.days) ? daysStore.parse(raw.days) : {}
  kept.push(daysStore.set(mergeDays(daysStore.get(), theirs, daysFromResults(resultsStore.get()))))
  // A part missing from the file leaves yours as it is.
  if ('settings' in raw) kept.push(settingsStore.set(settingsStore.parse(raw.settings)))
  if ('config' in raw) kept.push(configStore.set(configStore.parse(raw.config)))
  if ('keys' in raw) kept.push(keyStatsStore.set(keyStatsStore.parse(raw.keys)))
  if ('lessons' in raw) kept.push(lessonsStore.set(lessonsStore.parse(raw.lessons)))
  if ('reviews' in raw) kept.push(reviewStore.set(reviewStore.parse(raw.reviews)))
  if ('falling' in raw) {
    const theirs = fallingStore.parse(raw.falling)
    kept.push(fallingStore.set({ ...theirs, best: Math.max(theirs.best, fallingStore.get().best) }))
  }
  // Texts are added to yours, and one that both have comes from the file.
  const texts = Array.isArray(raw.texts)
    ? textsStore.parse(raw.texts)
    : fromOldText(typeof raw.customText === 'string' ? raw.customText : '')
  const ids = new Set(texts.map((t) => t.id))
  if (texts.length) kept.push(textsStore.set([...textsStore.get().filter((t) => !ids.has(t.id)), ...texts]))
  return kept.every(Boolean)
}
