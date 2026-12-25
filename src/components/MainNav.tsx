import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { ChartLine, Dumbbell, GraduationCap, Keyboard, Settings } from 'lucide-react'
import { colors, font, media, radius, space } from '../tokens.stylex'

const pages = [
  { to: '/', label: 'Test', icon: Keyboard },
  { to: '/lessons', label: 'Lessons', icon: GraduationCap },
  { to: '/practice', label: 'Practice', icon: Dumbbell },
  { to: '/keys', label: 'Keys', icon: Keycap },
  { to: '/history', label: 'History', icon: ChartLine },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const

/** The pages as icons, each with its name below it while it's pointed at or has the focus. */
export function MainNav() {
  return (
    <nav aria-label="Main" {...stylex.props(styles.nav)}>
      {pages.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          aria-label={label}
          activeOptions={{ exact: true, includeSearch: false }}
          {...stylex.props(styles.link)}
        >
          {({ isActive }) => (
            <>
              <span {...stylex.props(styles.icon, isActive && styles.current)}>
                <Icon size={19} aria-hidden />
              </span>
              <span aria-hidden {...stylex.props(styles.name)}>
                {label}
              </span>
            </>
          )}
        </Link>
      ))}
    </nav>
  )
}

/** A key with a letter on it, as the keyboard already stands for the test. */
function Keycap() {
  return (
    <span lang="ne" aria-hidden {...stylex.props(styles.keycap)}>
      क
    </span>
  )
}

const styles = stylex.create({
  nav: {
    display: 'flex',
    gap: { default: space[1], [media.narrow]: 0 },
    marginRight: 'auto',
    // The first icon, not the space around it, lines up with the page.
    marginLeft: { default: 0, [media.narrow]: -8 },
    // Taller than the header's line, without making it taller.
    marginBlock: -3,
  },
  link: {
    position: 'relative',
    borderRadius: radius.md,
    textDecoration: 'none',
    outlineColor: colors.accent,
    '--name': { default: '0', ':hover': '1', ':focus-visible': '1' },
  },
  icon: {
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    borderRadius: radius.md,
    color: { default: colors.muted, ':hover': colors.foreground },
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
  },
  current: { color: { default: colors.accent, ':hover': colors.accent } },
  name: {
    // A touch would leave it there.
    display: { default: 'block', '@media (hover: none)': 'none' },
    position: 'absolute',
    top: '100%',
    left: '50%',
    zIndex: 2,
    transform: 'translateX(-50%)',
    marginTop: space[1],
    paddingInline: space[2],
    paddingBlock: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.foreground,
    color: colors.background,
    fontSize: font.xs,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    opacity: 'var(--name)',
    transitionProperty: 'opacity',
    transitionDuration: '120ms',
  },
  keycap: {
    display: 'grid',
    placeItems: 'center',
    width: 18,
    height: 18,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'currentColor',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 700,
    lineHeight: 1,
  },
})
