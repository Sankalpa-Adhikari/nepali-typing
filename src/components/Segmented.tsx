import * as stylex from '@stylexjs/stylex'
import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { colors, font, media, radius, space } from '../tokens.stylex'

type Props<T extends string | number> = {
  label: string
  options: readonly { value: T; label: string; icon?: LucideIcon; /** A tooltip. */ title?: string }[]
  value: T
  onChange: (value: T) => void
  /** `plain` marks the choice by color and weight alone, for rows of many small groups. */
  look?: 'raised' | 'plain'
  /** As wide as there is room, with the same width for every choice. */
  fill?: boolean
}

/** A row of choices: real radio buttons, so arrow keys and screen readers work as usual. */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  look = 'raised',
  fill = false,
}: Props<T>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} {...stylex.props(styles.group, fill && styles.fill)}>
      {options.map((option) => (
        <label
          key={option.value}
          title={option.title}
          {...stylex.props(
            styles.option,
            fill && styles.centered,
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
          {option.icon && <option.icon size={12} aria-hidden />}
          {option.label}
        </label>
      ))}
    </div>
  )
}

const styles = stylex.create({
  group: { display: 'flex', flexWrap: 'wrap', gap: 2 },
  fill: { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '1fr', textAlign: 'center' },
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
  // Small, so that the config bar fits on one line. On a narrow screen it's in a dialog, with more room.
  plain: { gap: 4, paddingInline: 6, fontSize: { default: font.xs, [media.narrow]: font.sm } },
  centered: { justifyContent: 'center' },
  raised: { backgroundColor: colors.background },
  radio: { position: 'absolute', inset: 0, margin: 0, opacity: 0, cursor: 'pointer' },
})
