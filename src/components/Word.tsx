import * as stylex from '@stylexjs/stylex'
import { memo } from 'react'
import { locateClusters, splitClusters } from '../nepali/clusters'
import { colors } from '../tokens.stylex'

type Props = {
  word: string
  /** What was typed for this word; undefined if it hasn't been reached. */
  typed: string | undefined
  /** It's the word being typed now. */
  current: boolean
  /** Write what was typed under a wrong cluster. */
  showTypos?: boolean
}

/**
 * One target word. Scoring is per character, but drawing is per cluster, because
 * coloring parts of a conjunct separately would break its shape. A half-typed cluster
 * fills from the left instead.
 */
export const Word = memo(function Word({ word, typed = '', current, showTypos }: Props) {
  const clusters = locateClusters(word).map(({ text, from }) => {
    const done = typed.slice(from, from + text.length)
    return { text, from, done, wrong: !text.startsWith(done) }
  })
  const submittedWrong = !current && typed !== '' && typed !== word
  const extra = typed.slice(word.length)

  return (
    <span {...stylex.props(styles.word, submittedWrong && styles.submittedWrong)}>
      {clusters.map(({ text, from, done, wrong }) => (
        <span
          key={from}
          {...stylex.props(
            styles.cluster,
            wrong
              ? styles.wrong
              : done.length === text.length
                ? styles.correct
                : done !== '' && styles.partial(`${done.length / text.length}`),
          )}
        >
          {text}
          {wrong && showTypos && (
            <span aria-hidden {...stylex.props(styles.typo)}>
              {done}
            </span>
          )}
        </span>
      ))}
      {extra !== '' &&
        splitClusters(extra).map((text, i) => (
          <span key={`extra-${i}`} {...stylex.props(styles.cluster, styles.wrong, styles.extra)}>
            {text}
          </span>
        ))}
    </span>
  )
})

const styles = stylex.create({
  word: {
    whiteSpace: 'nowrap',
  },
  submittedWrong: {
    // An underline as well as red, so a mistake doesn't depend on telling colors apart.
    backgroundImage: `linear-gradient(${colors.error}, ${colors.error})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: '100% 2px',
    backgroundPosition: '0 80%',
  },
  cluster: {
    display: 'inline-block',
    position: 'relative',
    // Signs can be drawn outside the cluster's own box. This gives them room inside it
    // (a partial fill is clipped to the box) without moving anything.
    paddingInline: '0.2em',
    marginInline: '-0.2em',
  },
  correct: { color: colors.foreground },
  wrong: { color: colors.error },
  typo: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    fontSize: 'max(0.42em, 12px)',
    lineHeight: 1.1,
    opacity: 0.85,
  },
  extra: { opacity: 0.7 },
  partial: (fraction: string) => ({
    color: 'transparent',
    backgroundClip: 'text',
    backgroundImage: `linear-gradient(to right, ${colors.foreground} calc(0.2em + (100% - 0.4em) * ${fraction}), ${colors.muted} 0)`,
  }),
})
