import * as stylex from '@stylexjs/stylex'

// The light theme's values. The other themes override them in src/themes.ts.
export const colors = stylex.defineVars({
  background: '#f6f7f9',
  surface: '#e8ebf1',
  border: '#d3d8e2',
  foreground: '#1b2333',
  /** Secondary text, and words not typed yet. */
  muted: '#586479',
  /** The dark theme's amber, as bright as it can be and still be read on both background and surface. */
  accent: '#9c5800',
  accentForeground: '#ffffff',
  error: '#bf2536',
})

export const radius = stylex.defineConsts({
  sm: '5px',
  md: '8px',
  lg: '12px',
  full: '9999px',
})

export const space = stylex.defineConsts({
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  12: '48px',
})

export const font = stylex.defineConsts({
  sans: "'Noto Sans Devanagari Variable', 'Noto Sans Devanagari', system-ui, sans-serif",
  xs: '0.75rem',
  sm: '0.875rem',
  base: '1rem',
  lg: '1.25rem',
  xl: '1.75rem',
  hero: '4rem',
})

export const media = stylex.defineConsts({
  narrow: '@media (max-width: 640px)',
  wide: '@media (min-width: 900px)',
  reducedMotion: '@media (prefers-reduced-motion: reduce)',
})
