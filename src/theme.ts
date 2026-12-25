import * as stylex from '@stylexjs/stylex'
import { settingsStore, type Theme } from './storage/settings'
import { isDark, themeStyle } from './themes'
import { colors, font } from './tokens.stylex'

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

const styles = stylex.create({
  html: {
    backgroundColor: colors.background,
    color: colors.foreground,
    fontFamily: font.sans,
    fontSize: font.base,
    lineHeight: 1.5,
  },
})

/** Shown instead of the chosen theme, while looking through the list. */
let preview: Theme | undefined

/** Shows a theme without choosing it, until this is called with nothing. */
export function previewTheme(theme?: Theme) {
  preview = theme
  apply()
}

function apply() {
  const theme = preview ?? settingsStore.get().theme
  const resolved = theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : theme
  const html = document.documentElement
  const { className, style } = stylex.props(styles.html, themeStyle(resolved))
  html.className = className ?? ''
  // The colors of the theme before, if it kept them here.
  html.removeAttribute('style')
  for (const [name, value] of Object.entries(style ?? {})) html.style.setProperty(name, String(value))
  html.style.colorScheme = isDark(resolved) ? 'dark' : 'light'
  // The title bar of the installed app, and the browser's own bar on phones.
  const color = getComputedStyle(html).backgroundColor
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', color)
}

settingsStore.subscribe(apply)
systemDark.addEventListener('change', apply)
// Runs when main.tsx imports this module, before React's first render.
apply()
