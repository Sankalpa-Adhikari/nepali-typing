import * as stylex from '@stylexjs/stylex'
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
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
  { to: '/keys', label: 'Keys' },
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
          {pages.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true, includeSearch: false }}
              {...stylex.props(styles.navLink)}
            >
              {({ isActive }) => <span {...stylex.props(isActive && styles.navCurrent)}>{label}</span>}
            </Link>
          ))}
        </nav>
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
    justifyContent: 'space-between',
    paddingBlock: space[5],
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  faded: { opacity: { default: 0, ':focus-within': 1 } },
  brand: { fontSize: font.lg, fontWeight: 700, color: colors.accent, textDecoration: 'none' },
  nav: { display: 'flex', gap: { default: space[5], [media.narrow]: space[3] } },
  navLink: { fontSize: font.sm, color: { default: colors.muted, ':hover': colors.foreground }, textDecoration: 'none' },
  navCurrent: { color: colors.foreground, fontWeight: 600 },
  main: { display: 'flex', flexDirection: 'column', flexGrow: 1, paddingBlock: space[6] },
})
