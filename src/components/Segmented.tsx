import * as stylex from '@stylexjs/stylex'
import { type ReactNode, useId } from 'react'
import { colors, font, radius, space } from '../tokens.stylex'

type Props<T extends string | number> = {
  label: string
  options: readonly { value: T; label: string; icon?: ReactNode }[]
  value: T
  onChange: (value: T) => void
  /** `plain` marks the choice by color and weight alone, for rows of many small groups. */
  look?: 'raised' | 'plain'
}

/** A row of choices: real radio buttons, so arrow keys and screen readers work as usual. */
export function Segmented<T extends string | number>({ label, options, value, onChange, look = 'raised' }: Props<T>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} {...stylex.props(styles.group)}>
      {options.map((option) => (
        <label
          key={option.value}
          {...stylex.props(
            styles.option,
            option.value === value && styles.selected,
            option.value === value && look === 'raised' && styles.raised,
            look === 'plain' && styles.plain,
          )}
        >
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            {...stylex.props(styles.radio)}
          />
          {option.icon}
          {option.label}
        </label>
      ))}
    </div>
  )
}

const styles = stylex.create({
  group: { display: 'flex', flexWrap: 'wrap', gap: 2 },
  option: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    whiteSpace: 'nowrap',
    paddingInline: space[3],
    paddingBlock: 5,
    borderRadius: radius.md,
    fontSize: font.sm,
    color: { default: colors.muted, ':hover': colors.foreground },
    cursor: 'pointer',
    outlineWidth: { default: 0, ':focus-within': 2 },
    outlineStyle: { default: 'none', ':has(:focus-visible)': 'solid' },
    outlineColor: colors.accent,
  },
  selected: {
    color: { default: colors.accent, ':hover': colors.accent },
    fontWeight: 600,
  },
  plain: { paddingInline: 10 },
  raised: { backgroundColor: colors.background },
  radio: { position: 'absolute', inset: 0, margin: 0, opacity: 0, cursor: 'pointer' },
})
