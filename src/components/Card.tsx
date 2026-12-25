import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, media, radius, space } from '../tokens.stylex'

/** The one thing a page suggests, with the button to start it. */
export function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.content)}>
        <h2 {...stylex.props(styles.title)}>{title}</h2>
        {children}
      </div>
      {action}
    </section>
  )
}

const styles = stylex.create({
  card: {
    display: 'flex',
    flexDirection: { default: 'row', [media.narrow]: 'column' },
    alignItems: { default: 'center', [media.narrow]: 'stretch' },
    justifyContent: 'space-between',
    gap: space[5],
    padding: space[5],
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  content: { display: 'grid', gap: space[2], minWidth: 0 },
  title: { margin: 0, fontSize: font.lg, fontWeight: 650 },
})
