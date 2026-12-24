import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Trophy } from 'lucide-react'
import { useRef, useState } from 'react'
import { DailyProgress } from '../components/DailyProgress'
import { Dialog, DialogActions } from '../components/Dialog'
import { LineChart } from '../components/LineChart'
import { buttonStyles } from '../components/button-styles'
import { Button, PageTitle, Stat } from '../components/ui'
import { daysStore, describeResult, listKinds, personalBests, resultsStore } from '../storage/results'
import { useStore } from '../storage/store'
import { kindOf } from '../test/counting'
import { shownAccuracy } from '../test/stats'
import { colors, font, radius, space } from '../tokens.stylex'
import { capitalize } from '../util'

export const Route = createFileRoute('/history')({ component: HistoryPage })

const PAGE = 25
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })
const dayFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })
const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

function HistoryPage() {
  const all = useStore(resultsStore)
  const days = useStore(daysStore)
  const hasDays = Object.keys(days).length > 0
  const [kind, setKind] = useState('')
  const [shown, setShown] = useState(PAGE)

  if (all.length === 0) {
    return (
      <>
        <PageTitle note="Finish a test and it will show up here, with your progress and personal bests.">
          No results yet
        </PageTitle>
        <div>
          <Link to="/" {...stylex.props(buttonStyles.base, buttonStyles.primary)}>
            Take a test
          </Link>
        </div>
        {/* Only lessons or practice so far. */}
        {hasDays && (
          <div {...stylex.props(styles.daysOnly)}>
            <DailyProgress days={days} />
            <div {...stylex.props(styles.actions)}>
              <ClearHistory count={0} />
            </div>
          </div>
        )}
      </>
    )
  }

  const kinds = listKinds(all)
  // The chosen kind can disappear when another tab clears the history.
  const filter = kinds.some(({ id }) => id === kind) ? kind : ''
  const results = filter ? all.filter((r) => kindOf(r).id === filter) : all
  const bests = [...personalBests(results).values()].sort((a, b) => b.wpm - a.wpm)

  return (
    <div {...stylex.props(styles.page)}>
      <div {...stylex.props(styles.top)}>
        <h1 {...stylex.props(styles.title)}>History</h1>
        <label {...stylex.props(styles.filter)}>
          Show
          <select value={filter} onChange={(event) => setKind(event.target.value)} {...stylex.props(styles.select)}>
            <option value="">All tests</option>
            {kinds.map(({ id, name }) => (
              <option key={id} value={id}>
                {capitalize(name)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <dl {...stylex.props(styles.stats)}>
        <Stat label="Tests" value={results.length.toLocaleString('en')} />
        <Stat label="Fastest" value={`${Math.round(Math.max(...results.map((r) => r.wpm)))} WPM`} />
        <Stat label="Average speed" value={`${Math.round(average(results.map((r) => r.wpm)))} WPM`} />
        <Stat label="Average accuracy" value={`${shownAccuracy(average(results.map((r) => r.accuracy)))}%`} />
      </dl>

      {/* It's about all typing, so it doesn't follow the filter. */}
      {!filter && hasDays && <DailyProgress days={days} />}

      <section>
        <h2 {...stylex.props(styles.subtitle)}>WPM, oldest to newest</h2>
        <LineChart
          label="WPM of each test, oldest to newest"
          ticks={results.map((r) => dayFormat.format(r.at))}
          titles={results.map((r) => `${dateFormat.format(r.at)}, ${describeResult(r)}`)}
          series={[{ name: 'WPM', values: results.map((r) => r.wpm) }]}
          details={[{ name: '% accuracy', values: results.map((r) => shownAccuracy(r.accuracy)) }]}
        />
      </section>

      {bests.length > 0 && (
        <section>
          <h2 {...stylex.props(styles.subtitle)}>Personal bests</h2>
          <ul {...stylex.props(styles.bests)}>
            {bests.map((r) => (
              <li key={r.id}>
                <Link to="/results/$resultId" params={{ resultId: r.id }} {...stylex.props(styles.best)}>
                  <strong {...stylex.props(styles.bestWpm)}>{Math.round(r.wpm)}</strong>
                  <span>{capitalize(describeResult(r))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 {...stylex.props(styles.subtitle)}>All results</h2>
        <div {...stylex.props(styles.tableScroll)}>
          <table {...stylex.props(styles.table)}>
            <thead>
              <tr>
                <th {...stylex.props(styles.cell, styles.head, styles.text)}>Date</th>
                <th {...stylex.props(styles.cell, styles.head, styles.text)}>Test</th>
                <th {...stylex.props(styles.cell, styles.head)}>WPM</th>
                <th {...stylex.props(styles.cell, styles.head)}>Raw</th>
                <th {...stylex.props(styles.cell, styles.head)}>Accuracy</th>
                <th {...stylex.props(styles.cell, styles.head)}>Consistency</th>
              </tr>
            </thead>
            <tbody>
              {results
                .slice(-shown)
                .reverse()
                .map((r) => (
                  <tr key={r.id}>
                    <td {...stylex.props(styles.cell, styles.text)}>
                      <Link to="/results/$resultId" params={{ resultId: r.id }} {...stylex.props(styles.link)}>
                        {dateFormat.format(r.at)}
                      </Link>
                    </td>
                    <td {...stylex.props(styles.cell, styles.text)}>{capitalize(describeResult(r))}</td>
                    <td {...stylex.props(styles.cell)}>
                      {r.best && (
                        <Trophy size={13} aria-label="Personal best at the time" {...stylex.props(styles.trophy)} />
                      )}
                      {Math.round(r.wpm)}
                    </td>
                    <td {...stylex.props(styles.cell)}>{Math.round(r.raw)}</td>
                    <td {...stylex.props(styles.cell)}>{shownAccuracy(r.accuracy)}%</td>
                    <td {...stylex.props(styles.cell)}>{Math.round(r.consistency)}%</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div {...stylex.props(styles.actions)}>
          {results.length > shown && <Button onClick={() => setShown(shown + PAGE)}>Show more</Button>}
          <ClearHistory count={all.length} />
        </div>
      </section>
    </div>
  )
}

function ClearHistory({ count }: { count: number }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const results = count === 1 ? 'your only result' : `all ${count.toLocaleString('en')} results`
  const what =
    count === 0 ? 'your daily progress and XP' : `${results}, your personal bests, your daily progress and your XP`
  return (
    <>
      <Button look="danger" onClick={() => dialog.current?.showModal()}>
        Clear history
      </Button>
      <Dialog ref={dialog} title="Clear history?">
        <p {...stylex.props(styles.dialogText)}>
          This deletes {what}. It can't be undone, unless you have exported a backup in Settings.
        </p>
        <DialogActions>
          <Button autoFocus onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button
            look="danger"
            onClick={() => {
              dialog.current?.close()
              resultsStore.set([])
              daysStore.set({})
            }}
          >
            Clear history
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

const styles = stylex.create({
  page: { display: 'grid', gap: space[8], gridTemplateColumns: 'minmax(0, 1fr)' },
  daysOnly: { marginTop: space[12] },
  top: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[4] },
  title: { margin: 0, fontSize: font.xl, fontWeight: 650, lineHeight: 1.3 },
  filter: { display: 'flex', alignItems: 'center', gap: space[2], fontSize: font.sm, color: colors.muted },
  select: {
    height: 38,
    maxWidth: 260,
    paddingInline: space[3],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colors.muted,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    color: colors.foreground,
  },
  stats: { display: 'flex', flexWrap: 'wrap', columnGap: space[12], rowGap: space[4], margin: 0 },
  subtitle: { marginTop: 0, marginBottom: space[3], fontSize: font.base, fontWeight: 600 },
  bests: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
    columnGap: space[8],
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  best: {
    display: 'flex',
    alignItems: 'baseline',
    gap: space[3],
    paddingBlock: space[2],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: { default: colors.border, ':hover': colors.accent },
    color: colors.foreground,
    textDecoration: 'none',
  },
  bestWpm: { minWidth: '2.2ch', fontSize: font.lg, fontVariantNumeric: 'tabular-nums' },
  tableScroll: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: font.sm, fontVariantNumeric: 'tabular-nums' },
  cell: {
    textAlign: 'right',
    whiteSpace: 'nowrap',
    paddingBlock: space[2],
    paddingRight: 0,
    paddingLeft: space[4],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
  },
  head: { color: colors.muted, fontWeight: 400 },
  text: { textAlign: 'left', paddingLeft: 0, paddingRight: space[4] },
  link: { color: colors.foreground },
  trophy: { marginRight: space[2], color: colors.accent, verticalAlign: '-2px' },
  actions: { display: 'flex', justifyContent: 'space-between', gap: space[3], marginTop: space[5] },
  dialogText: { margin: 0 },
})
