// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultConfig, makeConfig, type Mode, toSearch } from './config'
import { createTest, reduce } from './engine'
import type { Run } from './run'
import type { CustomText } from './texts'

const KEY = 'nepali-typing:v1:'
const put = (name: string, value: unknown) => localStorage.setItem(KEY + name, JSON.stringify(value))

/** The stores read localStorage when they're first imported, so this is like opening the page. */
async function open() {
  vi.resetModules()
  return {
    ...(await import('./run')),
    ...(await import('../storage/results')),
    ...(await import('../storage/settings')),
    ...(await import('../storage/practice')),
    ...(await import('../storage/texts')),
    ...(await import('../storage/backup')),
    ...(await import('../storage/falling')),
    ...(await import('../storage/plan')),
    ...(await import('../nepali/meanings')),
  }
}

const config = (mode: Mode, amount?: unknown) => makeConfig(mode, amount, { punctuation: false, numbers: false })
const search = (mode: Mode, amount?: unknown) => toSearch(config(mode, amount))

const numbered = (from: number, count: number) => Array.from({ length: count }, (_, i) => `श${'ा'.repeat(from + i)}`)
/** A text of three parts of 50 words, all different. */
const long: CustomText = {
  id: 'ta',
  name: 'Long',
  text: numbered(0, 150).join(' '),
  partSize: 50,
  position: 0,
  usedAt: 1,
}
const short: CustomText = { id: 'tb', name: 'Short', text: 'घर पानी', partSize: 0, position: 0, usedAt: 9 }

/** Types the run's words without a mistake, and finishes it. */
function complete(run: Run | undefined) {
  if (!run) throw new Error('There is no run')
  let state = createTest(run.words().slice(0, 60), false, run.rule)
  let now = 1000
  for (const char of state.words.join(' ')) {
    now += 100
    state = reduce(state, char === ' ' ? { type: 'space', now } : { type: 'insert', char, now })
  }
  return run.finish(state)
}

beforeEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('opening a run', () => {
  it('takes what the URL asks for, or else the usual test', async () => {
    const app = await open()
    expect(app.openRun({})?.config).toEqual(defaultConfig)
    app.chooseUsualTest(config('words', 50))
    expect(app.openRun({})?.config).toEqual(config('words', 50))
    expect(app.openRun(search('time', 60))?.config).toEqual(config('time', 60))
  })

  it('needs a text for a custom test, unless it was only the usual one', async () => {
    put('config', config('custom', 'ta'))
    const app = await open()
    expect(app.openRun(search('custom'))).toBeUndefined()
    expect(app.openRun({})?.config).toEqual(defaultConfig)
  })

  it('takes the text used last when none is named or the named one is gone', async () => {
    const app = await open()
    app.textsStore.set([long, short])
    expect(app.openRun(search('custom', 'ta'))?.text?.name).toBe('Long')
    expect(app.openRun(search('custom'))?.config.amount).toBe('tb')
    expect(app.openRun(search('custom', 'gone'))?.config.amount).toBe('tb')
  })

  it('opens the usual test when there are no missed words to practise', async () => {
    const app = await open()
    expect(app.openRun(search('practice', 'missed'))?.config).toEqual(defaultConfig)
    app.practiceWordsStore.set([{ word: 'नेपाल', weight: 3 }])
    const run = app.openRun(search('practice', 'missed'))
    expect(run?.config.mode).toBe('practice')
    expect(run?.words().filter((word) => word === 'नेपाल').length).toBeGreaterThanOrEqual(3)
  })
})

describe('the usual test', () => {
  it('is never practice or a lesson, or a custom test without a text', async () => {
    const app = await open()
    app.chooseUsualTest(config('words', 10))
    for (const other of [config('practice', 'missed'), config('lesson'), config('custom')]) app.chooseUsualTest(other)
    expect(app.configStore.get()).toEqual(config('words', 10))
    app.textsStore.set([long])
    app.chooseUsualTest(config('custom', 'ta'))
    expect(app.openRun({})?.config).toEqual(config('custom', 'ta'))
  })

  it('is replaced when an older version or a backup made it practice', async () => {
    put('config', config('practice', 'missed'))
    const app = await open()
    expect(app.openRun({})?.config).toEqual(defaultConfig)
    const file = JSON.stringify({ app: 'nepali-typing', version: 1, config: config('practice', 'missed') })
    app.applyBackup(app.readBackup(file)!)
    expect(app.openRun({})?.config).toEqual(defaultConfig)
  })
})

describe('the words of a run', () => {
  it('are as many as asked for, with more to come in a timed test', async () => {
    const app = await open()
    expect(app.openRun(search('words', 25))?.words()).toHaveLength(25)
    const timed = app.openRun(search('time', 60))!
    expect(timed.words().length).toBeGreaterThanOrEqual(60)
    expect(timed.moreWords().length).toBeGreaterThanOrEqual(60)
  })

  it('are the next part of a text, and the same after a restart', async () => {
    const app = await open()
    app.textsStore.set([{ ...long, position: 50 }])
    const run = app.openRun(search('custom', 'ta'))!
    expect(run.text).toEqual({ name: 'Long', number: 2, count: 3 })
    expect(run.words()).toEqual(numbered(50, 50))
    expect(run.words()).toEqual(run.words())
  })
})

describe('joiners at the end of a word', () => {
  // Nobody can see them, so the space after the word would count as wrong.
  const text = { ...long, text: 'छन्\u200c \u200c गर्\u200dयो ठीक\u200d', partSize: 0 as const }
  const clean = ['छन्', 'गर्\u200dयो', 'ठीक']

  it('are gone from a text saved by an older version', async () => {
    put('texts', [text])
    const app = await open()
    expect(app.textsStore.get()[0]?.text.split(/\s+/)).toEqual(clean)
    expect(app.openRun(search('custom', 'ta'))?.words()).toEqual(clean)
  })

  it('can go without losing the place in a text, or skipping any of it', async () => {
    const words = long.text.split(' ')
    // A word of nothing else goes, so the words after it move up.
    const alone = words.with(10, '\u200c').join(' ')
    // A sentence end that a joiner hid moves the start of the next part, here past the place.
    const ending = words.with(51, 'हो।\u200c').join(' ')
    put('texts', [
      { ...long, id: 'alone', text: alone, position: 70 },
      { ...long, id: 'ending', text: ending, position: 50 },
      { ...long, id: 'whole', text: alone, partSize: 0, position: 70 },
    ])
    const app = await open()
    expect(app.textsStore.get().map((t) => t.position)).toEqual([69, 50, 69])
    expect(app.openRun(search('custom', 'alone'))?.text?.number).toBe(2)
    expect(app.openRun(search('custom', 'ending'))?.text?.number).toBe(1)
  })

  it('leave no text at all if there was nothing else', async () => {
    put('custom-text', '\u200c')
    const app = await open()
    expect(app.textsStore.get()).toEqual([])
    expect(app.openRun(search('custom'))).toBeUndefined()
    const result = complete(app.openRun(search('words', 10)))
    app.resultsStore.set([{ ...result, words: [{ word: '\u200c', typed: '', misses: 0, wpm: 0 }] }])
    expect(app.openRun({ ...search('words', 10), repeat: result.id })).toMatchObject({ repeated: false })
  })

  it('are gone from the words of older results', async () => {
    const app = await open()
    const result = complete(app.openRun(search('words', 10)))
    const words = text.text.split(' ').map((word) => ({ word, typed: word, misses: 0, wpm: 30 }))
    app.resultsStore.set([{ ...result, words }])
    expect(app.openRun({ ...search('words', 10), repeat: result.id })?.words()).toEqual(clean)
    app.practiceWordsStore.set([{ word: 'छन्\u200c', weight: 3 }])
    expect(app.openRun(search('practice', 'missed'))?.words()).toContain('छन्')
  })
})

describe('finishing a run', () => {
  it('moves the text on, but not the run', async () => {
    const app = await open()
    app.textsStore.set([long])
    const run = app.openRun(search('custom', 'ta'))!
    const result = complete(run)
    expect(result.text).toEqual({ name: 'Long', number: 1, count: 3 })
    expect(app.textsStore.get()[0]?.position).toBe(50)
    expect(run.text?.number).toBe(1)
    expect(app.openRun(search('custom', 'ta'))?.text?.number).toBe(2)
  })

  it('goes on by the number of words asked for', async () => {
    const app = await open()
    app.textsStore.set([long])
    const asked = { ...search('custom', 'ta'), words: 20 }
    const result = complete(app.openRun(asked))
    expect(result.text).toEqual({ name: 'Long', number: 1, count: 8 })
    expect(app.describeResult(result)).toBe('custom text, 20 words “Long”')
    expect(app.openRun(asked)?.words()).toEqual(numbered(20, 20))
    expect((await open()).resultsStore.get()[0]?.config).toEqual(result.config)
  })

  it('still saves the result when the text was deleted meanwhile', async () => {
    const app = await open()
    app.textsStore.set([long, short])
    const run = app.openRun(search('custom', 'ta'))
    app.deleteText('ta')
    expect(complete(run)).toMatchObject({ config: { amount: 'ta' }, text: { name: 'Long' } })
    expect(app.resultsStore.get()).toHaveLength(1)
    expect(app.textsStore.get()).toEqual([short])
  })
})

describe('a document', () => {
  const document = (text?: string) =>
    toSearch(makeConfig('document', 120, { punctuation: false, numbers: false, text }))

  it('is all of a text from its start, and leaves the place in it alone', async () => {
    const app = await open()
    app.textsStore.set([{ ...long, text: long.text.replace(' ', '\n'), position: 50 }, short])
    const run = app.openRun(document('ta'))!
    expect(run).toMatchObject({ config: { amount: 120, text: 'ta' }, paragraphs: [0, 1], text: { name: 'Long' } })
    expect(run.words()).toEqual(numbered(0, 150))
    const result = complete(run)
    expect(app.describeResult(result)).toBe('document, 2 minutes “Long”')
    expect(app.listKinds([result]).map(({ name }) => name)).toEqual(['document, 2 minutes “Long”'])
    expect(app.textsStore.get()[0]?.position).toBe(50)
    // It's still the same kind once it was stored and read again.
    expect((await open()).resultsStore.get()[0]?.config).toEqual(result.config)
  })

  it('can be only the first words of a text', async () => {
    const app = await open()
    app.textsStore.set([{ ...long, text: `${numbered(0, 15).join(' ')}\n${numbered(15, 30).join('\n')}`, position: 5 }])
    const run = app.openRun({ ...document('ta'), words: 16 })!
    expect(run.words()).toEqual(numbered(0, 16))
    expect(run.paragraphs).toEqual([0, 15])
    // A number that isn't allowed is left out.
    expect(app.openRun({ ...document('ta'), words: 3 })?.words()).toHaveLength(45)
  })

  it('is made of passages without a text, and never of another text than asked for', async () => {
    const app = await open()
    app.textsStore.set([short])
    const run = app.openRun(document())!
    expect(run.text).toBeUndefined()
    expect(run.paragraphs!.length).toBeGreaterThan(10)
    expect(run.words()).toEqual(run.words())
    expect(app.openRun(document('gone'))).toBeUndefined()
  })

  it('can be the usual test, with passages once its text is gone', async () => {
    const app = await open()
    app.textsStore.set([long])
    app.chooseUsualTest(makeConfig('document', 600, { punctuation: false, numbers: false, text: 'ta' }))
    expect(app.openRun({})).toMatchObject({ config: { mode: 'document', amount: 600 }, text: { name: 'Long' } })
    app.deleteText('ta')
    expect(app.openRun({})).toMatchObject({ config: { mode: 'document', amount: 600, text: null }, text: undefined })
  })
})

describe('a repeat', () => {
  it('has the same words, and does not move the text', async () => {
    const app = await open()
    app.textsStore.set([long])
    const first = complete(app.openRun(search('custom', 'ta')))
    const repeat = app.openRun({ ...search('custom', 'ta'), repeat: first.id })!
    expect(repeat).toMatchObject({ repeated: true, text: { name: 'Long', number: 1 } })
    expect(repeat.words()).toEqual(numbered(0, 50))
    expect(complete(repeat).notCounted).toBe('repeat')
    expect(app.textsStore.get()[0]?.position).toBe(50)
    // Finishing replaced the last uncounted result, which doesn't matter to this run.
    expect(repeat.words()).toEqual(numbered(0, 50))
  })

  it('keeps the name of a text that was deleted', async () => {
    const app = await open()
    for (const others of [[], [short]]) {
      app.textsStore.set([long, ...others])
      const first = complete(app.openRun(search('custom', 'ta')))
      app.deleteText('ta')
      const repeat = app.openRun({ ...search('custom', 'ta'), repeat: first.id })
      expect(repeat?.words()).toEqual(numbered(0, 50))
      expect(complete(repeat)).toMatchObject({ config: { amount: 'ta' }, text: { name: 'Long' }, notCounted: 'repeat' })
    }
  })

  it('can be started partway, where restarting would give other words', async () => {
    const app = await open()
    app.textsStore.set([long])
    const run = app.openRun(search('words', 10))!
    expect(run.newWords).toBe(true)
    const first = complete(run)
    expect(first.notCounted).toBeUndefined()
    let state = createTest(['घर'], false, run.rule)
    state = reduce(state, { type: 'insert', char: 'घ', now: 1000 })
    state = reduce(state, { type: 'repeat' })
    for (const char of 'घर') state = reduce(state, { type: 'insert', char, now: 2000 })
    expect(run.finish(state).notCounted).toBe('repeat')
    for (const same of [search('custom', 'ta'), search('challenge'), { ...search('words', 10), repeat: first.id }]) {
      expect(app.openRun(same)?.newWords).toBe(false)
    }
  })

  it('is an ordinary test when the result is gone', async () => {
    const app = await open()
    const run = app.openRun({ ...search('words', 10), repeat: 'gone' })
    expect(run?.repeated).toBe(false)
    expect(complete(run).notCounted).toBeUndefined()
  })
})

describe('the rule and pace of a run', () => {
  it('stay as they were when it was opened', async () => {
    const app = await open()
    app.settingsStore.set({ ...app.defaultSettings, mistakes: 'stop', pace: 'custom', paceWpm: 44 })
    const run = app.openRun({})
    app.settingsStore.set({ ...app.defaultSettings, mistakes: 'free', pace: 'off' })
    expect(run).toMatchObject({ rule: 'stop', pace: 44 })
  })

  it('follow earlier tests of the same kind, and say when there are none', async () => {
    const app = await open()
    app.settingsStore.set({ ...app.defaultSettings, pace: 'best' })
    expect(app.openRun(search('words', 10))).toMatchObject({ pace: undefined, noPaceYet: true })
    const { wpm } = complete(app.openRun(search('words', 10)))
    expect(app.openRun(search('words', 10))).toMatchObject({ pace: wpm, noPaceYet: false })
    app.settingsStore.set({ ...app.settingsStore.get(), mistakes: 'stop' })
    expect(app.openRun(search('words', 10))).toMatchObject({ pace: undefined, noPaceYet: true })
    // Nothing is missing where there's never a pace.
    expect(app.openRun(search('lesson'))).toMatchObject({ pace: undefined, noPaceYet: false })
  })
})

describe('when the browser has no room', () => {
  it('says which result will be lost, until one is kept again', async () => {
    const app = await open()
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    })
    const lost = complete(app.openRun(search('words', 10)))
    expect(app.wasKept(lost.id)).toBe(false)
    expect(app.findResult(lost.id)).toEqual(lost)
    vi.unstubAllGlobals()
    const kept = complete(app.openRun(search('words', 10)))
    expect(app.wasKept(kept.id)).toBe(true)
    // It was written along with the new one.
    expect(app.wasKept(lost.id)).toBe(true)
  })

  it('goes on saying so while it is still not saved, and saves it once a deleted text makes room', async () => {
    const app = await open()
    app.textsStore.set([long])
    const real = localStorage
    vi.stubGlobal('localStorage', {
      setItem: (key: string, value: string) => {
        const full = real.getItem(`${KEY}texts`) !== '[]'
        if (full && key.endsWith(':results')) throw new DOMException('full', 'QuotaExceededError')
        real.setItem(key, value)
      },
    })
    const first = complete(app.openRun(search('words', 10)))
    const second = complete(app.openRun(search('words', 10)))
    // An uncounted test doesn't touch the results, so all of its own is kept.
    const repeat = complete(app.openRun({ ...search('words', 10), repeat: first.id }))
    expect([first, second, repeat].map((r) => app.wasKept(r.id))).toEqual([false, false, true])
    expect(real.getItem(`${KEY}results`)).toBeNull()

    app.deleteText('ta')
    expect([first, second].map((r) => app.wasKept(r.id))).toEqual([true, true])
    expect(JSON.parse(real.getItem(`${KEY}results`)!).map((r: { id: string }) => r.id)).toEqual([first.id, second.id])
  })

  it('notices when only the place in a text was lost', async () => {
    const app = await open()
    app.textsStore.set([long])
    const run = app.openRun(search('custom', 'ta'))
    const real = localStorage
    vi.stubGlobal('localStorage', {
      setItem: (key: string, value: string) => {
        if (key.endsWith(':texts')) throw new DOMException('full', 'QuotaExceededError')
        real.setItem(key, value)
      },
    })
    expect(app.wasKept(complete(run).id)).toBe(false)
  })
})

describe('tests made from the dictionary', () => {
  it('say what to fetch first, and only once', async () => {
    const app = await open()
    expect(app.prepareRun(search('words', 25))).toBeUndefined()
    const phrases = { ...search('words', 25), level: 'phrases' as const }
    await app.prepareRun(phrases)
    expect(app.prepareRun(phrases)).toBeUndefined()
    const words = app.openRun(phrases)!.words()
    expect(words).toHaveLength(25)
    expect(words.every((word) => word && !word.includes(' '))).toBe(true)
    // All but perhaps the last, which can be cut off.
    expect(app.findPhrases(app.loadedPhrases()!, words).length).toBeGreaterThan(5)
  })

  it('are counted, but a personal best only with words', async () => {
    const app = await open()
    const phrases = { ...search('words', 25), level: 'phrases' as const }
    for (const [asked, best] of [
      [phrases, true],
      [search('quote', 'meaning'), false],
    ] as const) {
      await app.prepareRun(asked)
      const result = complete(app.openRun(asked))
      expect([result.notCounted, result.best]).toEqual([undefined, best])
    }
    expect(app.resultsStore.get()).toHaveLength(2)
  })

  it('include the word of the day, which is practice', async () => {
    const app = await open()
    await app.prepareRun(search('practice', 'today'))
    const run = app.openRun(search('practice', 'today'))!
    expect(run.words()[1]).toBe('-')
    expect(run.words()).toEqual(run.words())
    expect(complete(run).notCounted).toBe('practice')
  })
})

describe('the daily challenge', () => {
  it('counts the first time each day', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 5, 12) })
    try {
      const app = await open()
      const first = app.openRun(search('challenge'))!
      expect(complete(first).notCounted).toBeUndefined()
      const again = app.openRun(search('challenge'))!
      expect(again.words()).toEqual(first.words())
      expect(complete(again).notCounted).toBe('repeat')
      vi.setSystemTime(new Date(2026, 0, 6, 12))
      const tomorrow = app.openRun(search('challenge'))!
      expect(tomorrow.words()).not.toEqual(first.words())
      expect(complete(tomorrow).notCounted).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('the review', () => {
  it('opens with the words that are due, or else the usual test', async () => {
    const app = await open()
    app.reviewStore.set({ घर: { step: 0, due: '2099-01-01' } })
    expect(app.openRun(search('practice', 'review'))?.config).toEqual(defaultConfig)
    app.reviewStore.set({ घर: { step: 0, due: '2020-01-01' } })
    const run = app.openRun(search('practice', 'review'))!
    expect(run.words()).toContain('घर')
    complete(run)
    expect(app.reviewStore.get().घर?.step).toBe(1)
  })
})

describe('a game', () => {
  it('adds to the day and the review, but not to the history', async () => {
    const app = await open()
    const word = { word: 'घर', typed: 'घर', misses: 1, wpm: 0 }
    const id = app.saveGame({ dailySeconds: 60, accuracy: 100, words: [word] })
    expect(app.findReward(id)?.total).toBe(30)
    expect(Object.values(app.daysStore.get())).toEqual([{ seconds: 60, tests: 1, xp: 30 }])
    expect(app.reviewStore.get()).toHaveProperty('घर')
    expect(app.resultsStore.get()).toEqual([])
  })
})

describe('a backup', () => {
  it('has the reviews and the best game, and one from before them leaves yours alone', async () => {
    const app = await open()
    app.reviewStore.set({ घर: { step: 1, due: '2026-01-05' } })
    app.fallingStore.set({ best: 80, pool: 'weak' })
    const file = app.createBackup()
    app.reviewStore.set({})
    app.fallingStore.set({ best: 90, pool: 'common' })
    app.applyBackup(app.readBackup(file)!)
    expect(app.reviewStore.get()).toEqual({ घर: { step: 1, due: '2026-01-05' } })
    expect(app.fallingStore.get()).toEqual({ best: 90, pool: 'weak' })
    app.applyBackup(app.readBackup(JSON.stringify({ app: 'nepali-typing', version: 1 }))!)
    expect(app.reviewStore.get()).toHaveProperty('घर')
    expect(app.fallingStore.get().best).toBe(90)
  })

  it('or storage with nonsense in it does no harm', async () => {
    put('reviews', { घर: { step: 'a', due: 5 }, पानी: { step: 0, due: '2026-01-05' } })
    put('plan', { day: 5, done: 'weak' })
    put('falling', { best: 'high', pool: 'gone' })
    const app = await open()
    expect(Object.keys(app.reviewStore.get())).toEqual(['पानी'])
    expect(app.planStore.get().done).toEqual([])
    expect(app.fallingStore.get()).toEqual({ best: 0, pool: 'common' })
  })
})
