import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { buttonStyles } from '../components/button-styles'
import { Dialog, DialogActions } from '../components/Dialog'
import { KeyHeatmap } from '../components/KeyHeatmap'
import { Button, PageTitle } from '../components/ui'
import { keycap, strokeForChar } from '../nepali/layout'
import { keyStatsStore } from '../storage/practice'
import { useStore } from '../storage/store'
import { rankKeys, usualSlip } from '../test/keys'
import { colors, font, space } from '../tokens.stylex'

export const Route = createFileRoute('/keys')({ component: KeysPage })

const SHOWN = 10

function KeysPage() {
  const stats = useStore(keyStatsStore)
  const [all, setAll] = useState(false)
  const ranked = rankKeys(stats)

  if (ranked.length === 0) {
    return (
      <>
        <PageTitle note="Finish a test or two, and this page will show which characters slow you down or go wrong.">
          Your keys
        </PageTitle>
        <div>
          <Link to="/" {...stylex.props(buttonStyles.base, buttonStyles.primary)}>
            Take a test
          </Link>
        </div>
      </>
    )
  }

  return (
    <div {...stylex.props(styles.page)}>
      <div {...stylex.props(styles.top)}>
        <PageTitle note="Based mostly on your last 50 presses of each character. Your weakest few are also marked on the keyboard while you type.">
          Your keys
        </PageTitle>
        <Link
          to="/"
          search={{ mode: 'practice', amount: 'weak' }}
          {...stylex.props(buttonStyles.base, buttonStyles.primary)}
        >
          Practise weak keys
        </Link>
      </div>

      <KeyHeatmap stats={stats} />

      <section>
        <h2 {...stylex.props(styles.title)}>Weakest first</h2>
        <div {...stylex.props(styles.scroll)}>
          <table {...stylex.props(styles.table)}>
            <thead>
              <tr>
                <th {...stylex.props(styles.cell, styles.head)}>Character</th>
                <th {...stylex.props(styles.cell, styles.head)}>Key</th>
                <th {...stylex.props(styles.cell, styles.head, styles.number)}>Wrong</th>
                <th {...stylex.props(styles.cell, styles.head, styles.number)}>Time to press</th>
                <th {...stylex.props(styles.cell, styles.head, styles.last)}>Usually pressed instead</th>
              </tr>
            </thead>
            <tbody>
              {(all ? ranked : ranked.slice(0, SHOWN)).map(({ char, stat }) => {
                const stroke = strokeForChar(char)
                const slip = usualSlip(char, stat)
                return (
                  <tr key={char}>
                    <td {...stylex.props(styles.cell, styles.char)}>{keycap(char)}</td>
                    <td {...stylex.props(styles.cell)}>
                      {stroke && `${stroke.shift ? 'Shift + ' : ''}${stroke.key.latin.toUpperCase()}`}
                    </td>
                    <td {...stylex.props(styles.cell, styles.number)}>{Math.round(stat.miss * 100)}%</td>
                    <td {...stylex.props(styles.cell, styles.number)}>
                      {stat.ms ? `${(stat.ms / 1000).toFixed(2)} s` : '–'}
                    </td>
                    <td {...stylex.props(styles.cell, styles.last)}>
                      {slip && keycap(slip.typed)}
                      {slip?.shiftOnly && (
                        <span {...stylex.props(styles.hint)}>
                          {stroke?.shift ? 'Shift was missed' : 'Shift was held'}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div {...stylex.props(styles.actions)}>
          {ranked.length > SHOWN && (
            <Button onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${ranked.length}`}</Button>
          )}
          <Reset />
        </div>
      </section>
    </div>
  )
}

function Reset() {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <Button look="danger" onClick={() => dialog.current?.showModal()}>
        Start over
      </Button>
      <Dialog ref={dialog} title="Forget your key statistics?">
        <p {...stylex.props(styles.text)}>The app starts learning your weak keys from scratch. Your history stays.</p>
        <DialogActions>
          <Button autoFocus onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button look="danger" onClick={() => keyStatsStore.set({})}>
            Forget them
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

const styles = stylex.create({
  page: { display: 'grid', gap: space[8], gridTemplateColumns: 'minmax(0, 1fr)' },
  top: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: space[4],
  },
  title: { marginTop: 0, marginBottom: space[3], fontSize: font.base, fontWeight: 600 },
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
  char: { fontSize: font.lg },
  number: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  last: { paddingLeft: space[8], paddingRight: 0 },
  hint: { marginLeft: space[3], color: colors.muted },
  actions: { display: 'flex', justifyContent: 'space-between', gap: space[3], marginTop: space[5] },
  text: { margin: 0 },
})
