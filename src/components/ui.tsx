import * as stylex from '@stylexjs/stylex'
import type { ComponentProps, ReactNode } from 'react'
import { colors, font, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'

type ButtonProps = Omit<ComponentProps<'button'>, 'className' | 'style'> & {
  look?: keyof Omit<typeof buttonStyles, 'base'>
}

export function Button({ look = 'quiet', type = 'button', ...props }: ButtonProps) {
  return <button type={type} {...props} {...stylex.props(buttonStyles.base, buttonStyles[look])} />
}

type PageTitleProps = {
  children: ReactNode
  note?: ReactNode
  /** Shown at the end of the heading's line. */ action?: ReactNode
}

export function PageTitle({ children, note, action }: PageTitleProps) {
  return (
    <header {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.titleLine)}>
        <h1 {...stylex.props(styles.title)}>{children}</h1>
        {action}
      </div>
      {note && <p {...stylex.props(styles.note)}>{note}</p>}
    </header>
  )
}

/** A figure with its name. `hero` is for the one or two numbers a page is about. */
export function Stat({ label, value, note, hero }: { label: string; value: string; note?: string; hero?: boolean }) {
  return (
    <div>
      <dt {...stylex.props(styles.statLabel)}>{label}</dt>
      <dd {...stylex.props(styles.statValue, hero && styles.statHero)}>
        {value}
        {note && <span {...stylex.props(styles.statNote)}>{note}</span>}
      </dd>
    </div>
  )
}

const styles = stylex.create({
  header: { marginBottom: space[8] },
  titleLine: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space[4] },
  title: { margin: 0, fontSize: font.xl, fontWeight: 650, lineHeight: 1.3 },
  note: { marginBlock: 0, marginTop: space[2], color: colors.muted, maxWidth: '62ch' },
  statLabel: { fontSize: font.sm, color: colors.muted },
  statValue: { margin: 0, fontSize: font.xl, fontWeight: 600, lineHeight: 1.25 },
  statNote: { marginLeft: space[2], fontSize: font.sm, fontWeight: 400, color: colors.muted },
  statHero: { fontSize: font.hero, lineHeight: 1.1, color: colors.accent },
})
