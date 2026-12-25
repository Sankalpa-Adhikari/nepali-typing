import { monkeytypeThemes } from '../monkeytype-themes'
import { defaultConfig, canBeUsual, parseConfig } from '../test/config'
import { type MistakeRule, mistakeRules } from '../test/engine'
import { isPaceWpm, type Pace, paces } from '../test/pace'
import { type Goal, goals } from '../test/rewards'
import { createStore, isRecord } from './store'

export const ownThemes = ['light', 'dark', 'lokta', 'phewa', 'sindur', 'angar'] as const
export type OwnTheme = (typeof ownThemes)[number]
export type Theme = 'system' | OwnTheme | keyof typeof monkeytypeThemes

export const themes: readonly Theme[] = [
  'system',
  ...ownThemes,
  ...(Object.keys(monkeytypeThemes) as (keyof typeof monkeytypeThemes)[]),
]

export const fontSizes = ['small', 'medium', 'large'] as const
export type FontSize = (typeof fontSizes)[number]

export const goalNames = Object.keys(goals) as Goal[]

export type Settings = {
  theme: Theme
  fontSize: FontSize
  smoothCaret: boolean
  liveWpm: boolean
  keyboard: boolean
  /** The same for lessons, which are about finding the keys. */
  lessonKeyboard: boolean
  /** Show what was typed under a mistake. */
  showTypos: boolean
  /** Show what the current word means in lessons and practice. */
  meanings: boolean
  mistakes: MistakeRule
  /** Refuse a key pressed with the Shift on its own side. */
  oppositeShift: boolean
  pace: Pace
  /** The speed for the pace `custom`. */
  paceWpm: number
  dailyGoal: Goal
}

export const defaultSettings: Settings = {
  theme: 'system',
  fontSize: 'medium',
  smoothCaret: true,
  liveWpm: true,
  keyboard: true,
  lessonKeyboard: true,
  showTypos: true,
  meanings: false,
  mistakes: 'free',
  oppositeShift: false,
  pace: 'off',
  paceWpm: 30,
  dailyGoal: 'regular',
}

export const settingsStore = createStore<Settings>('settings', (raw) => {
  if (!isRecord(raw)) return defaultSettings
  const flag = (
    key: 'smoothCaret' | 'liveWpm' | 'keyboard' | 'lessonKeyboard' | 'showTypos' | 'meanings' | 'oppositeShift',
  ) => (typeof raw[key] === 'boolean' ? raw[key] : defaultSettings[key])
  return {
    theme: themes.find((t) => t === raw.theme) ?? defaultSettings.theme,
    fontSize: fontSizes.find((s) => s === raw.fontSize) ?? defaultSettings.fontSize,
    smoothCaret: flag('smoothCaret'),
    liveWpm: flag('liveWpm'),
    keyboard: flag('keyboard'),
    lessonKeyboard: flag('lessonKeyboard'),
    showTypos: flag('showTypos'),
    meanings: flag('meanings'),
    mistakes: mistakeRules.find((r) => r === raw.mistakes) ?? defaultSettings.mistakes,
    oppositeShift: flag('oppositeShift'),
    pace: paces.find((p) => p === raw.pace) ?? defaultSettings.pace,
    paceWpm: isPaceWpm(raw.paceWpm) ? raw.paceWpm : defaultSettings.paceWpm,
    dailyGoal: goalNames.find((g) => g === raw.dailyGoal) ?? defaultSettings.dailyGoal,
  }
})

/** The kind of test taken last, used when the URL doesn't name one. */
export const configStore = createStore('config', (raw) => {
  const config = parseConfig(raw)
  return config && canBeUsual(config) ? config : defaultConfig
})
