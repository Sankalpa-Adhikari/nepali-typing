import * as stylex from '@stylexjs/stylex'
import { Star } from 'lucide-react'
import { starAccuracy } from '../test/lesson-progress'
import { colors } from '../tokens.stylex'

/** The stars of a lesson, out of three. */
export function Stars({ count, size = 16 }: { count: number; size?: number }) {
  return (
    <span role="img" aria-label={`${count} of ${starAccuracy.length} stars`} {...stylex.props(styles.stars)}>
      {starAccuracy.map((accuracy, i) => (
        <Star key={accuracy} size={size} aria-hidden {...stylex.props(i < count ? styles.earned : styles.open)} />
      ))}
    </span>
  )
}

const styles = stylex.create({
  stars: { display: 'inline-flex', gap: 2, verticalAlign: 'middle' },
  earned: { color: colors.accent, fill: colors.accent },
  open: { color: colors.muted, opacity: 0.5 },
})
