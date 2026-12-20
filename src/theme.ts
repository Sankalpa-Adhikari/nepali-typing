import * as stylex from '@stylexjs/stylex'
import { settingsStore } from './storage/settings'
import { darkTheme, loktaTheme, phewaTheme } from './themes'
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

function apply() {
  const { theme } = settingsStore.get()
  const resolved = theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : theme
  const override = { light: null, dark: darkTheme, lokta: loktaTheme, phewa: phewaTheme }[resolved]
  const html = document.documentElement
  html.className = stylex.props(styles.html, override).className ?? ''
  html.style.colorScheme = resolved === 'dark' || resolved === 'phewa' ? 'dark' : 'light'
  // The title bar of the installed app, and the browser's own bar on phones.
  const color = getComputedStyle(html).backgroundColor
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', color)
}

settingsStore.subscribe(apply)
systemDark.addEventListener('change', apply)
// Runs when main.tsx imports this module, before React's first render.
apply()
