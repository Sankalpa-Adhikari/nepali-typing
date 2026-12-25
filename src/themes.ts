import * as stylex from '@stylexjs/stylex'
import { monkeytypeThemes } from './monkeytype-themes'
import type { OwnTheme, Theme } from './storage/settings'
import { colors } from './tokens.stylex'

/** A color for each of the tokens. */
export type Palette = Record<
  'background' | 'surface' | 'border' | 'foreground' | 'muted' | 'accent' | 'accentForeground' | 'error',
  string
>

/** The defaults again, for something light on a page in another theme. */
const lightTheme = stylex.createTheme(colors, {})

// Every text color here has a contrast of at least 4.5 on both background and surface.
const darkTheme = stylex.createTheme(colors, {
  background: '#15181f',
  surface: '#1f242e',
  border: '#303746',
  foreground: '#eceff4',
  muted: '#8d97ab',
  accent: '#f0a92e',
  accentForeground: '#1c1404',
  error: '#ff7070',
})

/** Lokta, the handmade Nepali paper. */
const loktaTheme = stylex.createTheme(colors, {
  background: '#f1e6d0',
  surface: '#e5d7bb',
  border: '#cfbd9a',
  foreground: '#33261a',
  muted: '#69553e',
  accent: '#1a6355',
  accentForeground: '#ffffff',
  error: '#ad221b',
})

/** Phewa, the lake in Pokhara. */
const phewaTheme = stylex.createTheme(colors, {
  background: '#0d2a33',
  surface: '#143843',
  border: '#24505c',
  foreground: '#e6f3f1',
  muted: '#8fb0b5',
  accent: '#8fdcae',
  accentForeground: '#06231a',
  error: '#ff9385',
})

// The next two have the colors of sankalpa-adhikari-sa.github.io: neutral, with one vermilion.
// Mistakes are its pink, as a red would look too much like the accent.

/** Sindur, the vermilion powder. The accent, the gray and the pink are a little darker than on the site, for contrast. */
const sindurTheme = stylex.createTheme(colors, {
  background: '#ffffff',
  surface: '#f5f5f5',
  border: '#e5e5e5',
  foreground: '#0a0a0a',
  muted: '#6f6f6f',
  accent: '#ce3800',
  accentForeground: '#ffffff',
  error: '#d61666',
})

/** Angar, glowing embers. */
const angarTheme = stylex.createTheme(colors, {
  background: '#0a0a0a',
  surface: '#171717',
  border: '#262626',
  foreground: '#fafafa',
  muted: '#a1a1a1',
  accent: '#fa4c15',
  accentForeground: '#0a0a0a',
  error: '#fb4583',
})

const ownStyles = {
  light: lightTheme,
  dark: darkTheme,
  lokta: loktaTheme,
  phewa: phewaTheme,
  sindur: sindurTheme,
  angar: angarTheme,
} satisfies Record<OwnTheme, unknown>

const styles = stylex.create({
  // The colors go into the element's style attribute, so the CSS doesn't grow with every theme.
  palette: (palette: Palette) => ({
    [colors.background]: palette.background,
    [colors.surface]: palette.surface,
    [colors.border]: palette.border,
    [colors.foreground]: palette.foreground,
    [colors.muted]: palette.muted,
    [colors.accent]: palette.accent,
    [colors.accentForeground]: palette.accentForeground,
    [colors.error]: palette.error,
  }),
})

export type ShownTheme = Exclude<Theme, 'system'>

const isOwn = (theme: ShownTheme): theme is OwnTheme => theme in ownStyles

/** What gives an element, and everything in it, the colors of a theme. */
export const themeStyle = (theme: ShownTheme) =>
  isOwn(theme) ? ownStyles[theme] : styles.palette(monkeytypeThemes[theme])

export const isDark = (theme: ShownTheme): boolean =>
  isOwn(theme) ? ['dark', 'phewa', 'angar'].includes(theme) : monkeytypeThemes[theme].dark
