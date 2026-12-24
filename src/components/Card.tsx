import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, radius, space } from '../tokens.stylex'

/** A part of the Practice page: what it is, and buttons to start it. */
export function Card({
  title,
  action,
  wide = false,
  children,
}: {
  title: string
  action?: ReactNode
  /** Takes the whole row. */
  wide?: boolean
  children: ReactNode
}) {
  return (
    <section aria-label={title} {...stylex.props(styles.card, wide && styles.wide)}>
      <h2 {...stylex.props(styles.title)}>{title}</h2>
      {children}
      {action && <div {...stylex.props(styles.actions)}>{action}</div>}
    </section>
  )
}

const styles = stylex.create({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    minWidth: 0,
    padding: space[5],
    borderRadius: radius.lg,
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
  },
  wide: { gridColumn: '1 / -1', backgroundColor: colors.surface, boxShadow: 'none' },
  title: { margin: 0, fontSize: font.lg, fontWeight: 650 },
  actions: { display: 'flex', flexWrap: 'wrap', gap: space[3], marginTop: 'auto', paddingTop: space[2] },
})
