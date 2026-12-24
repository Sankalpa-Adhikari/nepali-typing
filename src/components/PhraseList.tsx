import * as stylex from '@stylexjs/stylex'
import { findPhrases, usePhrases } from '../nepali/meanings'
import { colors, font, media, space } from '../tokens.stylex'

/** The phrases of a finished test and what they mean, which their words alone don't say. */
export function PhraseList({ words }: { words: readonly string[] }) {
  const phrases = usePhrases()
  const found = phrases ? findPhrases(phrases, words) : []
  if (found.length === 0) return null
  return (
    <section>
      <h2 {...stylex.props(styles.title)}>What the phrases mean</h2>
      <dl lang="ne" {...stylex.props(styles.list)}>
        {found.map(({ phrase, meaning }) => (
          <div key={phrase} {...stylex.props(styles.row)}>
            <dt>{phrase}</dt>
            <dd {...stylex.props(styles.meaning)}>{meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const styles = stylex.create({
  title: { marginTop: 0, marginBottom: space[2], fontSize: font.base, fontWeight: 600 },
  list: { margin: 0, lineHeight: 1.7 },
  row: {
    display: 'grid',
    gridTemplateColumns: { default: '240px minmax(0, 1fr)', [media.narrow]: 'minmax(0, 1fr)' },
    columnGap: space[5],
    paddingBlock: space[2],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
  },
  meaning: { margin: 0, color: colors.muted },
})
