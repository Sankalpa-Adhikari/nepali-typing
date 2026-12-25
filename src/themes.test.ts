// @vitest-environment happy-dom
import { expect, test } from 'vitest'
import { contrast } from './contrast'
import { monkeytypeThemes } from './monkeytype-themes'
import { ownThemes, themes } from './storage/settings'

test.each(Object.entries(monkeytypeThemes))('%s can be read', (_, theme) => {
  for (const color of [theme.foreground, theme.muted, theme.accent, theme.error]) {
    expect(contrast(color, theme.background)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(color, theme.surface)).toBeGreaterThanOrEqual(4.5)
  }
  expect(contrast(theme.accentForeground, theme.accent)).toBeGreaterThanOrEqual(4.5)
})

test('no two themes have the same name', () => {
  expect(new Set(themes).size).toBe(1 + ownThemes.length + Object.keys(monkeytypeThemes).length)
})
