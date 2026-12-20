import * as stylex from '@stylexjs/stylex'
import { type ReactNode, type RefObject, useId } from 'react'
import { colors, font, radius, space } from '../tokens.stylex'

type Props = { ref: RefObject<HTMLDialogElement | null>; title: string; children: ReactNode; onClose?: () => void }

/** A native modal dialog: open it with `ref.current.showModal()`. */
export function Dialog({ ref, title, children, onClose }: Props) {
  const id = useId()
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} {...stylex.props(styles.dialog)}>
      <h2 id={id} {...stylex.props(styles.title)}>
        {title}
      </h2>
      {children}
    </dialog>
  )
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div {...stylex.props(styles.actions)}>{children}</div>
}

const styles = stylex.create({
  dialog: {
    width: 'calc(100% - 32px)',
    maxWidth: 420,
    padding: space[6],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    color: colors.foreground,
    '::backdrop': { backgroundColor: 'rgb(0 0 0 / 0.5)' },
  },
  title: { marginTop: 0, marginBottom: space[3], fontSize: font.base, fontWeight: 600 },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: space[3], marginTop: space[5] },
})
