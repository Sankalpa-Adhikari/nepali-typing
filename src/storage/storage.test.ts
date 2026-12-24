// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTest, reduce } from '../test/engine'
import type { TestConfig } from '../test/config'
import type { Result } from './results'

const KEY = 'nepali-typing:v1:'
const put = (name: string, value: unknown) => localStorage.setItem(KEY + name, JSON.stringify(value))
const stored = (name: string) => JSON.parse(localStorage.getItem(KEY + name) ?? 'null')

/** The stores read localStorage when they're first imported, so this is like opening the page. */
async function open() {
  vi.resetModules()
  return {
    ...(await import('./store')),
    ...(await import('./results')),
    ...(await import('./settings')),
    ...(await import('./practice')),
    ...(await import('./texts')),
    ...(await import('./backup')),
  }
}

const words10: TestConfig = { mode: 'words', amount: 10, punctuation: false, numbers: false, level: 'common' }

const result = (id: string, change: Partial<Result> = {}): Result => ({
  id,
  at: new Date(2026, 0, 5, 12).getTime(),
  config: words10,
  wpm: 30,
  raw: 32,
  accuracy: 95,
  consistency: 80,
  seconds: 20,
  characters: { correct: 50, incorrect: 1, extra: 0, missed: 0 },
  samples: [{ wpm: 30, raw: 32, errors: 0 }],
  sampleSeconds: 1,
  best: false,
  ...change,
})

/** Types the words without a mistake, one key every 100 ms. */
function finishedTest(words: string[]) {
  let state = createTest(words, false, 'free')
  let now = 1000
  for (const char of words.join(' ')) {
    now += 100
    state = reduce(state, char === ' ' ? { type: 'space', now } : { type: 'insert', char, now })
  }
  return state.status === 'done' ? state : reduce(state, { type: 'space', now: now + 100 })
}

beforeEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('a store', () => {
  it('keeps what was set for the next visit', async () => {
    const first = await open()
    first.settingsStore.set({ ...first.defaultSettings, theme: 'lokta' })
    expect((await open()).settingsStore.get().theme).toBe('lokta')
  })

  it('starts from the defaults when the stored text is not JSON', async () => {
    for (const name of ['settings', 'config', 'results', 'days', 'keys', 'lessons', 'texts'])
      localStorage.setItem(KEY + name, '{broken')
    const app = await open()
    expect(app.settingsStore.get()).toEqual(app.defaultSettings)
    expect(app.configStore.get().mode).toBe('time')
    expect(app.resultsStore.get()).toEqual([])
    expect(app.daysStore.get()).toEqual({})
    expect(app.keyStatsStore.get()).toEqual({})
    expect(app.lessonsStore.get()).toEqual({})
    expect(app.textsStore.get()).toEqual([])
  })

  it('says so when the browser has no room, but goes on working', async () => {
    const app = await open()
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    })
    expect(app.settingsStore.set({ ...app.defaultSettings, theme: 'dark' })).toBe(false)
    expect(app.settingsStore.get().theme).toBe('dark')
  })

  it('takes over a change made in another tab', async () => {
    const app = await open()
    const listener = vi.fn()
    app.settingsStore.subscribe(listener)
    const newValue = JSON.stringify({ ...app.defaultSettings, theme: 'phewa' })
    window.dispatchEvent(new StorageEvent('storage', { key: `${KEY}settings`, newValue }))
    expect(app.settingsStore.get().theme).toBe('phewa')
    expect(listener).toHaveBeenCalledOnce()
  })
})

describe('settings', () => {
  it('replace only the values that are not allowed', async () => {
    put('settings', {
      theme: 'neon',
      fontSize: 'large',
      liveWpm: 'yes',
      keyboard: false,
      paceWpm: -4,
      dailyGoal: 'huge',
    })
    const { settingsStore, defaultSettings } = await open()
    expect(settingsStore.get()).toEqual({ ...defaultSettings, fontSize: 'large', keyboard: false })
  })
})

describe('results', () => {
  it('drop damaged entries and keep the others', async () => {
    const { config: _, ...noConfig } = result('b')
    put('results', [result('a'), null, 7, noConfig, { ...result('c'), wpm: 'fast' }, result('d')])
    expect((await open()).resultsStore.get().map((r) => r.id)).toEqual(['a', 'd'])
  })

  it('drop the words of a result if they are damaged', async () => {
    const good = { word: 'घर', typed: 'घर', misses: 0, wpm: 30 }
    put('results', [
      result('a', { words: [good, { ...good, misses: 1, slip: { expected: 'घ', typed: 'ग' } }] }),
      { ...result('b'), words: [{ ...good, typed: 3 }] },
      { ...result('c'), words: [{ ...good, slip: {} }] },
      { ...result('d'), words: [{ ...good, slip: 'घ' }] },
    ])
    expect((await open()).resultsStore.get().map((r) => r.words?.length)).toEqual([2, undefined, undefined, undefined])
  })

  it('are saved with the day, the keys and the personal best', async () => {
    const app = await open()
    const { result: saved } = app.saveResult(words10, finishedTest(Array.from({ length: 10 }, () => 'घर')))
    expect(saved).toMatchObject({ best: true, accuracy: 100 })
    expect(saved.notCounted).toBeUndefined()
    expect(stored('results')).toHaveLength(1)
    expect(Object.values(stored('days'))).toMatchObject([{ tests: 1 }])
    expect(stored('keys')['घ'].count).toBe(10)
    expect(app.findResult(saved.id)).toEqual(saved)
  })

  it('leave repeats out of the history, but can still show them', async () => {
    const app = await open()
    const { result: saved } = app.saveResult(words10, finishedTest(['घर', 'पानी']), { repeated: true })
    expect(saved).toMatchObject({ notCounted: 'repeat', best: false })
    expect(app.resultsStore.get()).toEqual([])
    expect(app.findResult(saved.id)).toEqual(saved)
  })

  it('add no daily time for a repeat that was abandoned', async () => {
    const app = await open()
    const time15 = { ...words10, mode: 'time', amount: 15 } as TestConfig
    const second = (raw: number) => ({ wpm: 0, raw, errors: 0 })
    const test = { ...finishedTest(['घर']), samples: [60, 0, 0, 0, 0, 0].map(second) }
    const { result: saved } = app.saveResult(time15, test, { repeated: true })
    expect(saved.notCounted).toBe('abandoned')
    expect(app.daysStore.get()).toEqual({})
  })

  it('add a long pause to the day only in part, also after importing a backup', async () => {
    const app = await open()
    // An hour between the first key and the second.
    let test = reduce(createTest(['घर'], false, 'free'), { type: 'insert', char: 'घ', now: 1000 })
    test = reduce(test, { type: 'insert', char: 'र', now: 3_601_000 })
    const { result: saved } = app.saveResult({ ...words10, mode: 'quote', amount: 'short' }, test)
    expect(saved.seconds).toBe(3600)
    const seconds = () => Object.values(app.daysStore.get()).map((day) => day.seconds)
    expect(seconds()).toEqual([10])
    app.applyBackup(app.readBackup(app.createBackup())!)
    expect(seconds()).toEqual([10])
  })

  it('give XP for the time of days saved before there was any', async () => {
    put('days', { '2026-01-05': { seconds: 90, tests: 2 }, '2026-01-06': { seconds: 90, tests: 2, xp: 41 } })
    const days = (await open()).daysStore.get()
    expect(Object.values(days).map((day) => day.xp)).toEqual([30, 41])
  })

  it('earn XP, with a bonus for stars the lesson did not have yet', async () => {
    const app = await open()
    const lesson = { ...words10, mode: 'lesson', amount: 'first-keys' } as TestConfig
    const test = finishedTest(Array.from({ length: 24 }, () => 'नाम'))
    const first = app.saveResult(lesson, test).result
    const reward = app.findReward(first.id)!
    expect(reward).toMatchObject({ newStars: 3, stars: 30, streak: 1, before: 0 })
    const second = app.saveResult(lesson, test).result
    expect(app.findReward(second.id)).toMatchObject({ newStars: 0, stars: 0, streak: undefined, before: reward.total })
    expect(app.findReward(first.id)).toBeUndefined()
    expect(Object.values(stored('days'))).toMatchObject([{ xp: 2 * reward.total - 30 }])
  })

  it('move a custom text on, unless it was a repeat', async () => {
    const app = await open()
    const custom = { ...words10, mode: 'custom', amount: 'ta' } as TestConfig
    expect(app.saveResult(custom, finishedTest(['घर'])).textMovesOn).toBe(true)
    expect(app.saveResult(custom, finishedTest(['घर']), { repeated: true }).textMovesOn).toBe(false)
  })

  it('give earlier speeds of the same kind only, stop on error apart', async () => {
    const app = await open()
    app.resultsStore.set([
      result('a', { wpm: 30 }),
      result('b', { wpm: 20, stopOnError: true }),
      result('c', { wpm: 40, config: { ...words10, punctuation: true } }),
      result('d', { wpm: 35 }),
    ])
    expect(app.earlierSpeeds({ config: words10 })).toEqual([30, 35])
    expect(app.earlierSpeeds({ config: words10, stopOnError: true })).toEqual([20])
  })

  it('are listed by kind: a renamed text once, and texts sharing a name numbered', async () => {
    const { listKinds } = await open()
    const text = (id: string, amount: string, name: string, change: Partial<Result> = {}) =>
      result(id, {
        config: { ...words10, mode: 'custom', amount },
        text: { name, number: 1, count: 1 },
        ...change,
      })
    const kinds = listKinds([
      text('a', 'ta', 'Draft'),
      text('b', 'tb', 'Essay'),
      text('c', 'tb', 'Essay', { stopOnError: true }),
      text('d', 'ta', 'Essay'),
      text('e', 'ta', 'Essay', { stopOnError: true }),
      result('f', { config: { ...words10, amount: 100 } }),
      result('g'),
      result('h'),
    ])
    expect(kinds.map((k) => k.name)).toEqual([
      '10 words',
      '100 words',
      'custom text “Essay”',
      'custom text “Essay” (2)',
      'custom text “Essay” (2), stop on error',
      'custom text “Essay”, stop on error',
    ])
    expect(new Set(kinds.map((k) => k.id)).size).toBe(6)
  })

  it('over the limit drop the oldest, but never a personal best', async () => {
    const { trim } = await open()
    const list = [result('best', { wpm: 90 }), result('b'), result('c'), result('d')]
    expect(trim(list, 2).map((r) => r.id)).toEqual(['best', 'd'])
  })
})

describe('a backup', () => {
  /** Everything there is to lose. */
  async function fill() {
    const app = await open()
    app.settingsStore.set({ ...app.defaultSettings, theme: 'lokta', paceWpm: 44 })
    app.configStore.set(words10)
    app.resultsStore.set([result('a', { best: true })])
    app.daysStore.set({ '2026-01-05': { seconds: 500, tests: 9, xp: 210 } })
    app.keyStatsStore.set({ घ: { count: 9, miss: 0.1, ms: 300, instead: { ग: 0.1 } } })
    app.lessonsStore.set({ first: { accuracy: 97, wpm: 20 } })
    app.textsStore.set([{ id: 'ta', name: 'क', text: 'घर पानी', partSize: 50, position: 0, usedAt: 1 }])
    return app
  }
  type App = Awaited<ReturnType<typeof open>>
  const everything = (app: App) =>
    [
      app.settingsStore,
      app.configStore,
      app.resultsStore,
      app.daysStore,
      app.keyStatsStore,
      app.lessonsStore,
      app.textsStore,
    ].map((store) => store.get())
  const load = (app: App, json: string) => app.applyBackup(app.readBackup(json)!)

  it('brings everything back on another device', async () => {
    const old = await fill()
    const json = old.createBackup()
    localStorage.clear()
    const fresh = await open()
    expect(everything(fresh)).not.toEqual(everything(old))
    expect(fresh.readBackup(json)?.newResults).toBe(1)
    expect(load(fresh, json)).toBe(true)
    expect(everything(fresh)).toEqual(everything(old))
    // And it's still there on the next visit.
    expect(everything(await open())).toEqual(everything(old))
  })

  it('changes nothing when it is imported twice', async () => {
    const app = await fill()
    const before = everything(app)
    const json = app.createBackup()
    load(app, json)
    load(app, json)
    expect(everything(app)).toEqual(before)
  })

  it('adds to the history instead of replacing it, and works out the bests again', async () => {
    const app = await fill()
    const json = app.createBackup()
    app.resultsStore.set([
      result('slower', { at: new Date(2026, 0, 4).getTime(), wpm: 20, best: true }),
      result('faster', { at: new Date(2026, 0, 6).getTime(), wpm: 50, best: true }),
      result('later', { at: new Date(2026, 0, 7).getTime(), wpm: 25, best: true }),
    ])
    load(app, json)
    expect(app.resultsStore.get().map((r) => [r.id, r.best])).toEqual([
      ['slower', true],
      ['a', true],
      ['faster', true],
      ['later', false],
    ])
  })

  it('leaves alone what the file does not have', async () => {
    const app = await fill()
    const before = everything(app)
    load(app, JSON.stringify({ app: 'nepali-typing', version: 1, results: [] }))
    expect(everything(app)).toEqual(before)
  })

  it('is refused when it is not ours', async () => {
    const { readBackup } = await open()
    for (const json of [
      '',
      'hello',
      '[]',
      'null',
      '{}',
      '{"app":"other","version":1}',
      '{"app":"nepali-typing","version":2}',
    ])
      expect(readBackup(json)).toBeUndefined()
  })
})
