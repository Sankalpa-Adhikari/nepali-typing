import * as stylex from '@stylexjs/stylex'
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { GoalStatus } from '../components/GoalStatus'
import { PageTitle } from '../components/ui'
import { UpdateNotice } from '../components/UpdateNotice'
import { useFocusMode } from '../test/focus-mode'
import { colors, font, media, space } from '../tokens.stylex'

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: () => <PageTitle note="There is nothing at this address.">Page not found</PageTitle>,
})

const pages = [
  { to: '/', label: 'Test' },
  { to: '/lessons', label: 'Lessons' },
  { to: '/practice', label: 'Practice' },
  // Practice leads there as well.
  { to: '/keys', label: 'Keys', wideOnly: true },
  { to: '/history', label: 'History' },
  { to: '/settings', label: 'Settings' },
] as const

function RootLayout() {
  const focusMode = useFocusMode()
  return (
    <div {...stylex.props(styles.page)}>
      <header {...stylex.props(styles.header, focusMode && styles.faded)}>
        <Link to="/" {...stylex.props(styles.brand)}>
          <span lang="ne">टाइपिङ</span>
        </Link>
        <nav aria-label="Main" {...stylex.props(styles.nav)}>
          {pages.map(({ to, label, ...page }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true, includeSearch: false }}
              {...stylex.props(styles.navLink, 'wideOnly' in page && styles.wideOnly)}
            >
              {({ isActive }) => <span {...stylex.props(isActive && styles.navCurrent)}>{label}</span>}
            </Link>
          ))}
        </nav>
        <GoalStatus />
      </header>
      <main {...stylex.props(styles.main)}>
        <Outlet />
      </main>
      {/* Never in the way of a running test. */}
      <UpdateNotice hidden={focusMode} />
    </div>
  )
}

const styles = stylex.create({
  page: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100dvh',
    // Grows with large screens, up to where lines of words get too long to follow.
    maxWidth: 'clamp(1140px, 80vw, 1600px)',
    marginInline: 'auto',
    paddingInline: { default: space[4], '@media (min-width: 768px)': space[8] },
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: { default: space[6], [media.narrow]: space[2] },
    paddingBlock: space[5],
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  faded: { opacity: { default: 0, ':focus-within': 1 } },
  // On a small screen there is no room for it, and Test leads to the same page.
  brand: {
    display: { default: 'inline', [media.narrow]: 'none' },
    marginRight: 'auto',
    fontSize: font.lg,
    fontWeight: 700,
    color: colors.accent,
    textDecoration: 'none',
  },
  nav: {
    display: 'flex',
    marginRight: { default: 0, [media.narrow]: 'auto' },
    gap: { default: space[5], [media.narrow]: '10px' },
  },
  navLink: { fontSize: font.sm, color: { default: colors.muted, ':hover': colors.foreground }, textDecoration: 'none' },
  wideOnly: { display: { default: 'inline', [media.narrow]: 'none' } },
  navCurrent: { color: colors.foreground, fontWeight: 600 },
  main: { display: 'flex', flexDirection: 'column', flexGrow: 1, paddingBlock: space[6] },
})
