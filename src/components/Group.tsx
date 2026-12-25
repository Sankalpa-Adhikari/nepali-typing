import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, space } from '../tokens.stylex'

/** Rows that belong together, under a small heading. Each row draws the line above it. */
export function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div {...stylex.props(styles.group)}>
      <div {...stylex.props(styles.line)}>
        <h2 {...stylex.props(styles.title)}>{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}

const styles = stylex.create({
  group: { marginTop: { default: space[8], ':first-child': 0 } },
  line: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  title: { margin: 0, fontSize: font.sm, fontWeight: 600, color: colors.muted },
})
