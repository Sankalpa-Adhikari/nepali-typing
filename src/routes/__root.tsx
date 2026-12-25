import * as stylex from '@stylexjs/stylex'
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { GoalStatus } from '../components/GoalStatus'
import { MainNav } from '../components/MainNav'
import { PageTitle } from '../components/ui'
import { UpdateNotice } from '../components/UpdateNotice'
import { useFocusMode } from '../test/focus-mode'
import { colors, font, media, space } from '../tokens.stylex'

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: () => <PageTitle note="There is nothing at this address.">Page not found</PageTitle>,
})

function RootLayout() {
  const focusMode = useFocusMode()
  return (
    <div {...stylex.props(styles.page)}>
      <header {...stylex.props(styles.header, focusMode && styles.faded)}>
        <Link to="/" {...stylex.props(styles.brand)}>
          <span lang="ne">बाँदर टाइप</span>
        </Link>
        <MainNav />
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
    gap: { default: space[4], [media.narrow]: space[2] },
    paddingBlock: space[5],
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  faded: { opacity: { default: 0, ':focus-within': 1 } },
  // On a small screen there is no room for it, and Test leads to the same page.
  brand: {
    display: { default: 'inline', [media.narrow]: 'none' },
    fontSize: font.lg,
    fontWeight: 700,
    whiteSpace: 'nowrap',
    color: colors.accent,
    textDecoration: 'none',
  },
  main: { display: 'flex', flexDirection: 'column', flexGrow: 1, paddingBlock: space[6] },
})
