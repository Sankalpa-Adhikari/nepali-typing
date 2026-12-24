import * as stylex from '@stylexjs/stylex'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { keycap } from '../nepali/layout'
import { practiceWordsStore } from '../storage/practice'
import { type ReviewWord, wordsToPractise } from '../test/review'
import { colors, font, radius, space } from '../tokens.stylex'
import { MeaningDialog } from './MeaningDialog'
import { Button } from './ui'
import { Word } from './Word'

/** The words of a finished test, which ones went wrong and how, and a way to practise them. */
export function WordReview({ words }: { words: ReviewWord[] | undefined }) {
  const navigate = useNavigate()
  const [asked, setAsked] = useState<string>()
  if (!words) return <p {...stylex.props(styles.note)}>The words themselves are only kept for your recent tests.</p>

  const { missed, slow } = wordsToPractise(words)
  const wrong = words.filter((w) => w.misses > 0)
  const target = [missed.length > 0 && 'missed', slow.length > 0 && 'slow'].filter(Boolean).join(' and ')

  return (
    <section {...stylex.props(styles.section)}>
      <div {...stylex.props(styles.top)}>
        <h2 {...stylex.props(styles.title)}>Your words</h2>
        {target && (
          <Button
            onClick={() => {
              practiceWordsStore.set([...missed, ...slow])
              void navigate({ to: '/', search: { mode: 'practice', amount: 'missed' } })
            }}
          >
            Practise {target} words
          </Button>
        )}
      </div>
      <p lang="ne" {...stylex.props(styles.words)}>
        {words.map((w, i) => (
          <button
            key={i}
            type="button"
            aria-haspopup="dialog"
            onClick={() => setAsked(w.word)}
            {...stylex.props(styles.word, w.misses > 0 && w.typed === w.word && styles.fixed)}
          >
            <Word
              word={w.word}
              typed={w.typed}
              current={i === words.length - 1 && w.word.startsWith(w.typed)}
              showTypos
            />
          </button>
        ))}
      </p>
      <p {...stylex.props(styles.note)}>Select a word to see what it means.</p>
      {wrong.length === 0 ? (
        <p {...stylex.props(styles.note)}>No mistakes.</p>
      ) : (
        <>
          <p {...stylex.props(styles.note)}>Red words were left wrong. Dotted ones had a mistake that you fixed.</p>
          <div {...stylex.props(styles.scroll)}>
            <table {...stylex.props(styles.table)}>
              <thead>
                <tr>
                  <th {...stylex.props(styles.cell, styles.head)}>Word</th>
                  <th {...stylex.props(styles.cell, styles.head)}>You typed</th>
                  <th {...stylex.props(styles.cell, styles.head)}>First mistake</th>
                  <th {...stylex.props(styles.cell, styles.head, styles.number)}>Wrong keys</th>
                  <th {...stylex.props(styles.cell, styles.head, styles.number)}>WPM</th>
                </tr>
              </thead>
              <tbody>
                {wrong.map((w, i) => (
                  <tr key={i}>
                    <td {...stylex.props(styles.cell, styles.nepali)}>{w.word}</td>
                    <td {...stylex.props(styles.cell, w.typed !== w.word && styles.nepali)}>
                      {w.typed === w.word ? 'Fixed' : w.typed || 'Nothing'}
                    </td>
                    <td {...stylex.props(styles.cell)}>{w.slip && describeSlip(w.slip)}</td>
                    <td {...stylex.props(styles.cell, styles.number)}>{w.misses}</td>
                    <td {...stylex.props(styles.cell, styles.number)}>{w.wpm || '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <MeaningDialog word={asked} onClose={() => setAsked(undefined)} />
    </section>
  )
}

function describeSlip({ expected, typed }: { expected: string; typed: string }): string {
  if (expected === ' ') return `Extra ${keycap(typed)}`
  if (typed === ' ') return `Space before ${keycap(expected)}`
  return `${keycap(typed)} instead of ${keycap(expected)}`
}

const styles = stylex.create({
  section: { display: 'grid', gap: space[3], gridTemplateColumns: 'minmax(0, 1fr)', marginTop: space[4] },
  top: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  title: { margin: 0, fontSize: font.base, fontWeight: 600 },
  words: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '0.5em',
    maxHeight: 320,
    overflowY: 'auto',
    margin: 0,
    paddingInline: space[1],
    fontSize: font.lg,
    lineHeight: 2.6,
    color: colors.muted,
  },
  word: {
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.sm,
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
    color: 'inherit',
    font: 'inherit',
    lineHeight: 'inherit',
    cursor: 'pointer',
  },
  fixed: {
    backgroundImage: `radial-gradient(circle, ${colors.accent} 1px, transparent 1.4px)`,
    backgroundRepeat: 'repeat-x',
    backgroundSize: '5px 3px',
    backgroundPosition: '0 80%',
  },
  note: { margin: 0, fontSize: font.sm, color: colors.muted },
  scroll: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: font.sm },
  cell: {
    textAlign: 'left',
    whiteSpace: 'nowrap',
    paddingBlock: space[2],
    paddingLeft: 0,
    paddingRight: space[4],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
  },
  head: { color: colors.muted, fontWeight: 400 },
  nepali: { fontSize: font.base },
  number: { textAlign: 'right', paddingRight: 0, paddingLeft: space[4], fontVariantNumeric: 'tabular-nums' },
})
