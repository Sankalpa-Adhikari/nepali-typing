import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { calendarWeeks, dateOf, dayKey, type Days, formatDuration, streaks } from '../test/days'
import { colors, font, radius, space } from '../tokens.stylex'
import { Stat } from './ui'
import { at } from '../util'

const WEEKS = 53

const steps = [
  { from: 0, label: 'None' },
  { from: 1, label: 'Under 5 min' },
  { from: 5 * 60, label: '5-15 min' },
  { from: 15 * 60, label: '15-30 min' },
  { from: 30 * 60, label: '30 min or more' },
]
type Level = 0 | 1 | 2 | 3 | 4
/** Any finished test counts, even one under a second. */
const levelOf = (seconds: number) => steps.findLastIndex((step) => Math.ceil(seconds) >= step.from) as Level

const longDate = new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const monthName = new Intl.DateTimeFormat('en', { month: 'short' })
const inDays = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'day' : 'days'}`
const inTests = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'test' : 'tests'}`

/** Time typed and XP earned per day: today, the streak, and the past year as a calendar. */
export function DailyProgress({ days }: { days: Days }) {
  const [now] = useState(() => new Date())
  const today = dayKey(now)
  const { current, longest } = streaks(days, now)
  const weeks = calendarWeeks(now, WEEKS)
  const all = Object.values(days)
  const total = all.reduce((sum, day) => sum + day.seconds, 0)
  const xp = all.reduce((sum, day) => sum + day.xp, 0)

  return (
    <section>
      <h2 {...stylex.props(styles.title)}>Daily progress</h2>
      <dl {...stylex.props(styles.stats)}>
        <Stat label="Today" value={formatDuration(days[today]?.seconds ?? 0)} />
        <Stat label="Streak" value={inDays(current)} />
        <Stat label="Longest streak" value={inDays(longest)} />
        <Stat label="In total" value={formatDuration(total)} />
        <Stat label="XP today" value={(days[today]?.xp ?? 0).toLocaleString('en')} />
        <Stat label="Total XP" value={xp.toLocaleString('en')} />
      </dl>
      <p {...stylex.props(styles.note)}>
        {current > 0 && !days[today] ? 'Finish a test today to keep your streak. ' : ''}
        Lessons, practice and repeated tests count here too.
      </p>

      {/* Starts at the latest weeks when the year doesn't fit. The table below has the numbers. */}
      <div aria-hidden ref={scrollToEnd} {...stylex.props(styles.scroll)}>
        <div {...stylex.props(styles.calendar)}>
          {weeks.map((week, w) => {
            const starts = week.find((date) => date.getDate() === 1)
            return (
              <div key={dayKey(at(week, 0))} {...stylex.props(styles.week)}>
                {/* A name in the last column would stick out. */}
                <span {...stylex.props(styles.month)}>{starts && w < WEEKS - 1 && monthName.format(starts)}</span>
                {week.map((date) => {
                  const key = dayKey(date)
                  const day = days[key]
                  return (
                    <span
                      key={key}
                      title={`${longDate.format(date)}: ${day ? `${formatDuration(day.seconds)}, ${inTests(day.tests)}` : 'nothing typed'}`}
                      {...stylex.props(
                        styles.day,
                        levels[`level${day ? (Math.max(1, levelOf(day.seconds)) as Level) : 0}`],
                        key === today && styles.today,
                      )}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
      <div aria-hidden {...stylex.props(styles.legend)}>
        {steps.map((step, i) => (
          <span key={step.label} {...stylex.props(styles.legendItem)}>
            <span {...stylex.props(styles.swatch, levels[`level${i as Level}`])} />
            {step.label}
          </span>
        ))}
      </div>

      <details {...stylex.props(styles.details)}>
        <summary {...stylex.props(styles.summary)}>Show as a table</summary>
        <div {...stylex.props(styles.tableScroll)}>
          <table {...stylex.props(styles.table)}>
            <thead>
              <tr>
                <th {...stylex.props(styles.cell, styles.first)}>Day</th>
                <th {...stylex.props(styles.cell)}>Time</th>
                <th {...stylex.props(styles.cell)}>Tests</th>
                <th {...stylex.props(styles.cell)}>XP</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(days)
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([key, day]) => (
                  <tr key={key}>
                    <td {...stylex.props(styles.cell, styles.first)}>{longDate.format(dateOf(key))}</td>
                    <td {...stylex.props(styles.cell)}>{formatDuration(day.seconds)}</td>
                    <td {...stylex.props(styles.cell)}>{day.tests}</td>
                    <td {...stylex.props(styles.cell)}>{day.xp}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

function scrollToEnd(element: HTMLElement | null) {
  if (element) element.scrollLeft = element.scrollWidth
}

// One hue, stronger with more time.
const levels = stylex.create({
  level0: { backgroundColor: colors.surface },
  level1: { backgroundColor: `color-mix(in oklab, ${colors.accent} 30%, ${colors.surface})` },
  level2: { backgroundColor: `color-mix(in oklab, ${colors.accent} 52%, ${colors.surface})` },
  level3: { backgroundColor: `color-mix(in oklab, ${colors.accent} 76%, ${colors.surface})` },
  level4: { backgroundColor: colors.accent },
})

const styles = stylex.create({
  title: { marginTop: 0, marginBottom: space[3], fontSize: font.base, fontWeight: 600 },
  stats: { display: 'flex', flexWrap: 'wrap', columnGap: space[12], rowGap: space[4], margin: 0 },
  note: { marginTop: space[2], marginBottom: space[4], fontSize: font.sm, color: colors.muted },
  // Room for the ring around today.
  scroll: { overflowX: 'auto', padding: 2, margin: -2 },
  calendar: { display: 'grid', gridTemplateColumns: `repeat(${WEEKS}, minmax(12px, 1fr))`, gap: 3 },
  // A month's name is wider than its column, and mustn't stretch it.
  week: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 3, alignContent: 'start', minWidth: 0 },
  month: { height: 18, fontSize: font.xs, lineHeight: '18px', whiteSpace: 'nowrap', color: colors.muted },
  day: { aspectRatio: '1', borderRadius: 3 },
  today: { boxShadow: `0 0 0 2px ${colors.foreground}` },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: space[4],
    rowGap: space[1],
    marginTop: space[3],
    fontSize: font.sm,
    color: colors.muted,
  },
  legendItem: { display: 'inline-flex', alignItems: 'center', gap: space[2] },
  swatch: { width: 14, height: 14, borderRadius: radius.sm },
  details: { marginTop: space[3], fontSize: font.sm },
  summary: { color: colors.muted, cursor: 'pointer', width: 'fit-content' },
  tableScroll: { maxHeight: 280, overflow: 'auto', marginTop: space[2] },
  table: { borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' },
  cell: {
    textAlign: 'right',
    paddingBlock: space[1],
    paddingInline: space[3],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
    fontWeight: 400,
  },
  first: { textAlign: 'left', paddingLeft: 0 },
})
