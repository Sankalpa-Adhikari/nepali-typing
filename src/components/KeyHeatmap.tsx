import * as stylex from '@stylexjs/stylex'
import { keycap, rows } from '../nepali/layout'
import type { KeyStat, KeyStats } from '../test/keys'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { at } from '../util'

const steps = [
  { from: 0, label: 'Under 2%' },
  { from: 0.02, label: '2-5%' },
  { from: 0.05, label: '5-10%' },
  { from: 0.1, label: '10-20%' },
  { from: 0.2, label: '20% or more' },
]

const levelOf = (miss: number) => steps.findLastIndex((step) => miss >= step.from)

/**
 * The layout, shaded by how often each character goes wrong. A key is split in two: its
 * Shift character above, its plain one below. The table on the same page has the numbers.
 */
export function KeyHeatmap({ stats }: { stats: KeyStats }) {
  const half = (char: string) => {
    const stat: KeyStat | undefined = stats[char]
    const title = stat ? `${keycap(char)}: ${Math.round(stat.miss * 100)}% wrong` : `${keycap(char)}: not typed yet`
    return (
      <span
        title={title}
        {...stylex.props(
          styles.half,
          keycap(char).startsWith('ZW') && styles.joiner,
          stat ? levels[`level${levelOf(stat.miss) as 0 | 1 | 2 | 3 | 4}`] : styles.unseen,
        )}
      >
        {keycap(char)}
      </span>
    )
  }
  return (
    <div>
      <div aria-hidden {...stylex.props(styles.keyboard)}>
        {rows.map((row, r) => (
          <div key={r} {...stylex.props(styles.row)}>
            {/* Widths are in fifteenths of the keyboard, as on a real one. */}
            <div {...stylex.props(styles.indent(`${(at([0, 1.5, 1.75, 2.25], r) / 15) * 100}%`))} />
            {row.map((key) => (
              <div key={key.code} {...stylex.props(styles.key)}>
                {half(key.shift)}
                {half(key.base)}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div {...stylex.props(styles.legend)}>
        <span>Presses that went wrong:</span>
        {steps.map((step, i) => (
          <span key={step.label} {...stylex.props(styles.legendItem)}>
            <span {...stylex.props(styles.swatch, levels[`level${i as 0 | 1 | 2 | 3 | 4}`])} />
            {step.label}
          </span>
        ))}
        <span {...stylex.props(styles.legendItem)}>
          <span {...stylex.props(styles.swatch, styles.unseen)} />
          Not typed yet
        </span>
      </div>
    </div>
  )
}

// One hue, stronger as it gets worse, and never so strong that the letter gets hard to read.
const levels = stylex.create({
  level0: { backgroundColor: colors.surface },
  level1: { backgroundColor: `color-mix(in oklab, ${colors.error} 14%, ${colors.surface})` },
  level2: { backgroundColor: `color-mix(in oklab, ${colors.error} 26%, ${colors.surface})` },
  level3: { backgroundColor: `color-mix(in oklab, ${colors.error} 38%, ${colors.surface})` },
  level4: { backgroundColor: `color-mix(in oklab, ${colors.error} 52%, ${colors.surface})` },
})

const styles = stylex.create({
  keyboard: { maxWidth: 780, marginInline: 'auto' },
  row: { display: 'flex' },
  indent: (width: string) => ({ width, flexShrink: 0 }),
  key: {
    width: 'calc(100% / 15)',
    flexShrink: 0,
    padding: 2,
    display: 'grid',
    gap: 1,
  },
  half: {
    display: 'grid',
    placeItems: 'center',
    height: { default: 28, [media.narrow]: 24 },
    borderRadius: 3,
    overflow: 'hidden',
    color: colors.foreground,
    fontSize: { default: font.base, [media.narrow]: '0.6875rem' },
    lineHeight: 1,
  },
  joiner: { fontSize: { default: '0.6875rem', [media.narrow]: '0.4375rem' } },
  unseen: {
    backgroundColor: 'transparent',
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
    color: colors.muted,
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: space[4],
    rowGap: space[1],
    marginTop: space[4],
    fontSize: font.sm,
    color: colors.muted,
  },
  legendItem: { display: 'inline-flex', alignItems: 'center', gap: space[2] },
  swatch: { width: 16, height: 16, borderRadius: radius.sm, boxShadow: `inset 0 0 0 1px ${colors.border}` },
})
