import * as stylex from '@stylexjs/stylex'
import type { ComponentProps, ReactNode } from 'react'
import { colors, font, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'

type ButtonProps = Omit<ComponentProps<'button'>, 'className' | 'style'> & { look?: 'primary' | 'quiet' | 'danger' }

export function Button({ look = 'quiet', type = 'button', ...props }: ButtonProps) {
  return <button type={type} {...props} {...stylex.props(buttonStyles.base, buttonStyles[look])} />
}

export function PageTitle({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <header {...stylex.props(styles.header)}>
      <h1 {...stylex.props(styles.title)}>{children}</h1>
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
  title: { margin: 0, fontSize: font.xl, fontWeight: 650, lineHeight: 1.3 },
  note: { marginBlock: 0, marginTop: space[2], color: colors.muted, maxWidth: '62ch' },
  statLabel: { fontSize: font.sm, color: colors.muted },
  statValue: { margin: 0, fontSize: font.xl, fontWeight: 600, lineHeight: 1.25 },
  statNote: { marginLeft: space[2], fontSize: font.sm, fontWeight: 400, color: colors.muted },
  statHero: { fontSize: font.hero, lineHeight: 1.1, color: colors.accent },
})
