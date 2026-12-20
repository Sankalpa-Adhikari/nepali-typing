import * as stylex from '@stylexjs/stylex'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { Button } from './ui'

/**
 * Offers a new version once it has been downloaded. Until then, the old one keeps working as a whole.
 * Hide it with `hidden` rather than by unmounting it, as mounting registers the service worker.
 */
export function UpdateNotice({ hidden }: { hidden: boolean }) {
  const {
    needRefresh: [ready, setReady],
    updateServiceWorker,
  } = useRegisterSW()

  return (
    <div role="status" {...stylex.props(styles.place)}>
      {ready && !hidden && (
        <div {...stylex.props(styles.notice)}>
          A new version is ready.
          <Button look="primary" onClick={() => void updateServiceWorker(true)}>
            Reload
          </Button>
          <Button onClick={() => setReady(false)}>Later</Button>
        </div>
      )}
    </div>
  )
}

const styles = stylex.create({
  place: {
    position: 'fixed',
    insetInline: space[4],
    bottom: space[4],
    display: 'flex',
    // In the corner, so that it doesn't cover the space bar of the on-screen keyboard.
    justifyContent: { default: 'flex-end', [media.narrow]: 'center' },
    pointerEvents: 'none',
  },
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: space[3],
    padding: space[2],
    paddingLeft: space[4],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    fontSize: font.sm,
    pointerEvents: 'auto',
  },
})
