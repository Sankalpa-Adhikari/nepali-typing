import * as stylex from '@stylexjs/stylex'
import { colors } from './tokens.stylex'

// Every text color here has a contrast of at least 4.5 on both background and surface.
export const darkTheme = stylex.createTheme(colors, {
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
export const loktaTheme = stylex.createTheme(colors, {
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
export const phewaTheme = stylex.createTheme(colors, {
  background: '#0d2a33',
  surface: '#143843',
  border: '#24505c',
  foreground: '#e6f3f1',
  muted: '#8fb0b5',
  accent: '#8fdcae',
  accentForeground: '#06231a',
  error: '#ff9385',
})
