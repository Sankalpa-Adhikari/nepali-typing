/**
 * Makes src/monkeytype-themes.ts from the themes of Monkeytype.
 *
 *     bun scripts/monkeytype-themes.ts ../monkeytype-master && bun run format
 *
 * Monkeytype's secondary text is often too faint to read as small text, so colors are moved towards
 * black or white, only as far as the contrast needs. Nothing here runs in the app.
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { contrast, luminance } from '../src/contrast.ts'

type Source = Record<'bg' | 'main' | 'sub' | 'subAlt' | 'text' | 'error' | 'errorExtra' | 'colorfulError', string>

/** For everything that's read. */
const READABLE = 4.5
/** For the main text, so that it still stands out from secondary text. */
const STRONG = 6.1
/** Names that the app has for themes of its own. */
const renamed: Record<string, string> = { dark: 'monkey_dark' }

const folder = process.argv[2]
if (!folder) throw new Error('Give the folder of the Monkeytype repository.')
const { themes } = (await import(resolve(folder, 'frontend/src/ts/constants/themes.ts'))) as {
  themes: Record<string, Source>
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** `amount` of `b` in `a`, from 0 to 1. */
function mix(a: string, b: string, amount: number) {
  const other = channels(b)
  const mixed = channels(a).map((value, i) => Math.round(value + ((other[i] ?? 0) - value) * amount))
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

/** As #rrggbb, with any transparency worked into the background. */
function solid(hex: string, background: string) {
  const long = hex.length < 7 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex
  return long.length === 9 ? mix(background, long, parseInt(long.slice(7), 16) / 255) : long
}

/** The first step from `color` to `target` that passes. */
function move(color: string, target: string, passes: (color: string) => boolean) {
  for (let step = 0; step < 100; step++) {
    const moved = mix(color, target, step / 100)
    if (passes(moved)) return moved
  }
  return target
}

/** How different two colors look, roughly: 0.1 is easy to see. In OKLab. */
function difference(a: string, b: string) {
  const [p, q] = [a, b].map((hex) => {
    const [r = 0, g = 0, bl = 0] = channels(hex).map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl)
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ]
  }) as [number[], number[]]
  return Math.hypot(...p.map((value, i) => value - (q[i] ?? 0)))
}

function convert(theme: Source) {
  const originalBackground = solid(theme.bg, '#000000')
  const read = (color: string) => solid(color, originalBackground)
  const light = luminance(read(theme.text)) > luminance(originalBackground)
  // White on a bright color can't be read. That color is what makes the theme, so the text turns dark instead.
  const flipped = light && contrast('#ffffff', originalBackground) < 3.5
  const dark = light && !flipped
  const [ink, paper] = dark ? ['#ffffff', '#000000'] : ['#000000', '#ffffff']

  // Backgrounds of a middling brightness leave no room for two strengths of text.
  const roomy = (color: string) => contrast(color, ink) >= STRONG
  const background = move(originalBackground, paper, roomy)
  const surface = move(read(theme.subAlt), background, roomy)
  const text = (color: string, least = READABLE) =>
    move(read(color), ink, (c) => contrast(c, background) >= least && contrast(c, surface) >= least)

  const foreground = text(flipped ? theme.bg : theme.text, STRONG)
  // Words not typed yet have to look different from typed ones.
  const secondary = text(theme.sub)
  const muted = difference(secondary, foreground) < 0.1 ? text(mix(foreground, background, 0.6)) : secondary
  const accent = text(theme.main)
  // In some themes mistakes look like any other text, as Monkeytype marks them in more ways.
  const errors = [theme.error, theme.colorfulError, theme.errorExtra, dark ? '#ff5c5c' : '#c01c28'].map((c) => text(c))
  const error = errors.find((c) => difference(c, foreground) >= 0.1 && difference(c, muted) >= 0.1) ?? errors.at(-1)
  return {
    dark,
    background,
    // Some are the background's own color, which would hide what is drawn on it.
    surface: difference(surface, background) < 0.012 ? mix(background, paper, dark ? 0.2 : 0.4) : surface,
    border: mix(surface, foreground, 0.16),
    foreground,
    muted,
    accent,
    accentForeground:
      [background, paper, ink].find((c) => contrast(c, accent) >= READABLE) ?? (dark ? '#000000' : '#ffffff'),
    error,
  }
}

const converted = Object.entries(themes)
  .map(([name, theme]) => [renamed[name] ?? name, convert(theme)] as const)
  .sort(([a], [b]) => a.localeCompare(b, 'en'))

writeFileSync(
  new URL('../src/monkeytype-themes.ts', import.meta.url),
  `// Made by scripts/monkeytype-themes.ts from the themes of Monkeytype (GPL-3.0). Don't edit it by hand.
// https://github.com/monkeytypegame/monkeytype
import type { Palette } from './themes'

export const monkeytypeThemes = ${JSON.stringify(Object.fromEntries(converted), null, 2)} satisfies Record<string, Palette & { dark: boolean }>
`,
)
console.log(`${converted.length} themes`)
