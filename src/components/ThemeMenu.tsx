import * as stylex from '@stylexjs/stylex'
import { Check, ChevronDown, Monitor, Palette, Search } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { ownThemes, settingsStore, type Theme, themes } from '../storage/settings'
import { useStore } from '../storage/store'
import { previewTheme } from '../theme'
import { isDark, type ShownTheme, themeStyle } from '../themes'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { capitalize } from '../util'

const themeLabel = (theme: Theme) => capitalize(theme.replaceAll('_', ' '))

const own: readonly Theme[] = ['system', ...ownThemes]
const others = themes.filter((theme): theme is ShownTheme => !own.includes(theme))
const groups: { label: string; themes: readonly Theme[] }[] = [
  { label: 'Nepali Typing', themes: own },
  { label: 'Dark', themes: others.filter((theme) => isDark(theme)) },
  { label: 'Light', themes: others.filter((theme) => !isDark(theme)) },
]

function search(query: string) {
  const wanted = query
    .trim()
    .toLowerCase()
    .replaceAll(/[\s_]+/g, ' ')
  return groups
    .map((group) => ({
      ...group,
      themes: group.themes.filter((theme) => themeLabel(theme).toLowerCase().includes(wanted)),
    }))
    .filter((group) => group.themes.length > 0)
}

type Props = {
  /** Where the list opens. */
  placement?: 'above' | 'below'
  /** Can take the focus back to the typing. Otherwise it goes to the button. */
  onChosen?: () => void
}

/** A button that opens a list of the themes, to search and to look through: the page shows the one pointed at. */
export function ThemeMenu({ placement = 'above', onChosen }: Props) {
  const { theme } = useStore(settingsStore)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<Theme | undefined>(theme)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const optionId = (name: Theme) => `${id}-${name}`
  const below = placement === 'below'

  const found = search(query)
  const names = found.flatMap((group) => group.themes)

  useEffect(() => {
    if (!open) return
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
    // On a touch screen this would bring up the keyboard, over the list.
    if (window.matchMedia('(hover: hover)').matches) input.current?.focus({ preventScroll: true })
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    previewTheme(active)
    return () => previewTheme()
  }, [open, active])

  function toggle() {
    setQuery('')
    setActive(theme)
    setOpen(!open)
  }

  function choose(next: Theme) {
    settingsStore.set({ ...settingsStore.get(), theme: next })
    setOpen(false)
    if (onChosen) onChosen()
    else button.current?.focus()
  }

  function moveTo(next: Theme | undefined) {
    setActive(next)
    if (next) document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' })
  }

  function onSearch(next: string) {
    setQuery(next)
    list.current?.scrollTo({ top: 0 })
    setActive(next.trim() ? search(next)[0]?.themes[0] : theme)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!open) return
    const index = active ? names.indexOf(active) : -1
    if (event.key === 'ArrowDown') moveTo(names[(index + 1) % names.length])
    else if (event.key === 'ArrowUp') moveTo(names.at(index <= 0 ? -1 : index - 1))
    else if (event.key === 'PageDown') moveTo(names[Math.min(index + 8, names.length - 1)])
    else if (event.key === 'PageUp') moveTo(names[Math.max(index - 8, 0)])
    else if (event.key === 'Escape') {
      setOpen(false)
      button.current?.focus()
    } else if (event.key === 'Enter' && event.target === input.current) {
      if (active) choose(active)
    } else return
    event.preventDefault()
  }

  return (
    <div
      ref={root}
      onKeyDown={onKeyDown}
      // Tabbing out of it closes it.
      onBlur={(event) => event.relatedTarget && !root.current?.contains(event.relatedTarget) && setOpen(false)}
      {...stylex.props(styles.root, below && styles.rootBelow)}
    >
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Theme: ${themeLabel(theme)}`}
        title="Theme"
        onClick={toggle}
        {...stylex.props(styles.button, below && styles.field)}
      >
        {!below ? (
          <Palette size={14} aria-hidden />
        ) : theme === 'system' ? (
          <Monitor size={16} aria-hidden />
        ) : (
          <Swatch theme={theme} />
        )}
        {themeLabel(theme)}
        {below && <ChevronDown size={16} aria-hidden {...stylex.props(styles.end)} />}
      </button>
      {open && (
        <div {...stylex.props(styles.popup, below ? styles.popupBelow : styles.popupAbove)}>
          <div {...stylex.props(styles.search)}>
            <Search size={16} aria-hidden {...stylex.props(styles.searchIcon)} />
            <input
              ref={input}
              role="combobox"
              aria-label="Search themes"
              aria-expanded
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={active && optionId(active)}
              placeholder={`Search ${themes.length - 1} themes`}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => onSearch(event.target.value)}
              {...stylex.props(styles.input)}
            />
          </div>
          <div
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-label="Theme"
            // Keeps the focus in the search field when a heading or the scroll bar is pressed.
            onMouseDown={(event) => event.preventDefault()}
            {...stylex.props(styles.list)}
          >
            {found.map((group) => (
              <div key={group.label} role="group" aria-label={group.label}>
                <div aria-hidden {...stylex.props(styles.heading)}>
                  {group.label}
                  <span>{group.themes.length}</span>
                </div>
                {group.themes.map((name) => (
                  <div
                    key={name}
                    id={optionId(name)}
                    role="option"
                    aria-selected={name === theme}
                    onClick={() => choose(name)}
                    // Not on entering, which also happens when the list scrolls under a still mouse.
                    onPointerMove={(event) => event.pointerType === 'mouse' && name !== active && setActive(name)}
                    {...stylex.props(styles.option, name === active && styles.active, name === theme && styles.chosen)}
                  >
                    <Swatch theme={name} />
                    <span {...stylex.props(styles.name)}>{themeLabel(name)}</span>
                    {name === theme && <Check size={16} aria-hidden {...stylex.props(styles.end)} />}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {names.length === 0 && (
            <p role="status" {...stylex.props(styles.none)}>
              No theme has that name.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** The background of a theme with its accent, main text and secondary text on it. */
function Swatch({ theme }: { theme: Theme }) {
  if (theme === 'system')
    return (
      <span {...stylex.props(styles.system)}>
        <Monitor size={16} aria-hidden />
      </span>
    )
  return (
    <span aria-hidden data-swatch={theme} {...stylex.props(themeStyle(theme), styles.swatch)}>
      <span {...stylex.props(styles.dot, styles.accentDot)} />
      <span {...stylex.props(styles.dot, styles.textDot)} />
      <span {...stylex.props(styles.dot, styles.mutedDot)} />
    </span>
  )
}

const styles = stylex.create({
  root: { position: 'relative' },
  // On a phone it takes a line of its own, so that the list has the whole width.
  rootBelow: { flexShrink: 0, width: { default: 240, [media.narrow]: '100%' } },
  button: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingInline: space[2],
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
    fontSize: font.xs,
    color: { default: colors.muted, ':hover': colors.foreground },
    cursor: 'pointer',
    outlineColor: colors.accent,
  },
  field: {
    width: '100%',
    height: 42,
    gap: space[3],
    paddingInline: space[3],
    backgroundColor: colors.surface,
    fontSize: font.sm,
    color: colors.foreground,
  },
  popup: {
    position: 'absolute',
    right: 0,
    zIndex: 2,
    display: 'flex',
    flexDirection: 'column',
    maxHeight: 'min(420px, 60vh)',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    color: colors.foreground,
    boxShadow: '0 8px 24px rgb(0 0 0 / 0.25)',
  },
  popupAbove: { bottom: '100%', width: 'min(300px, calc(100vw - 32px))', marginBottom: space[1] },
  popupBelow: { top: '100%', width: { default: 300, [media.narrow]: '100%' }, marginTop: space[1] },
  search: {
    display: 'flex',
    alignItems: 'center',
    gap: space[2],
    flexShrink: 0,
    paddingInline: space[3],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
  },
  searchIcon: { flexShrink: 0, color: colors.muted },
  input: {
    flexGrow: 1,
    minWidth: 0,
    height: 42,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontSize: font.sm,
    // The caret in it, and the marked theme below, show where the focus is.
    outlineStyle: 'none',
    '::placeholder': { color: colors.muted, opacity: 1 },
  },
  list: {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    paddingInline: space[1],
    scrollbarWidth: 'thin',
    scrollbarColor: `${colors.border} transparent`,
  },
  heading: {
    position: 'sticky',
    top: 0,
    display: 'flex',
    justifyContent: 'space-between',
    height: 30,
    paddingInline: space[2],
    backgroundColor: colors.background,
    fontSize: font.xs,
    lineHeight: '30px',
    color: colors.muted,
  },
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: space[3],
    minHeight: 36,
    // Clear of the heading, which stays above it.
    scrollMarginTop: 30,
    scrollMarginBottom: space[1],
    paddingInline: space[2],
    borderRadius: radius.md,
    fontSize: font.sm,
    cursor: 'pointer',
  },
  active: { backgroundColor: colors.surface },
  chosen: { fontWeight: 600, color: colors.accent },
  name: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  end: { flexShrink: 0, marginLeft: 'auto' },
  none: { margin: 0, padding: space[4], textAlign: 'center', fontSize: font.sm, color: colors.muted },
  system: { display: 'grid', placeItems: 'center', flexShrink: 0, width: 46, height: 20 },
  // In the colors of the theme it stands for.
  swatch: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
    width: 46,
    height: 20,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
  },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  accentDot: { backgroundColor: colors.accent },
  textDot: { backgroundColor: colors.foreground },
  mutedDot: { backgroundColor: colors.muted },
})
