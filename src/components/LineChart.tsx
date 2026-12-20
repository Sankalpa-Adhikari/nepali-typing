import * as stylex from '@stylexjs/stylex'
import { CartesianGrid, Line, LineChart as Chart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { colors, font, radius, space } from '../tokens.stylex'
import { at, capitalize } from '../util'

export type Series = {
  name: string
  values: number[]
  /** Background detail rather than the main line. */ quiet?: boolean
}

type Props = {
  /** Says what the chart shows, for screen readers. */
  label: string
  series: Series[]
  /** One per point: short for the axis, long for the tooltip. */
  ticks: string[]
  titles: string[]
  /** Further facts for the tooltip and table that aren't drawn, one value per point. */
  details?: { name: string; values: number[] }[]
  /** Like `details`, but every point above zero also gets a cross on the main line. */
  marks?: { name: string; values: number[] }
}

const HEIGHT = 220
// Recharts takes plain props, not StyleX styles. Tokens are CSS variables, so they still follow the theme.
const axisText = { fill: colors.muted, fontSize: 12 }

export function LineChart({ label, series, ticks, titles, marks, details: extra = [] }: Props) {
  const details = marks ? [...extra, marks] : extra
  // Points are keyed by position, because two can share a tick (tests taken on the same day).
  const data = ticks.map((_, i) => ({ i, ...Object.fromEntries(series.map((s, n) => [`s${n}`, s.values[i]])) }))
  // Quiet lines first, so the main line is drawn on top.
  const lines = series.map((s, n) => ({ ...s, dataKey: `s${n}` })).sort((a, b) => Number(!!b.quiet) - Number(!!a.quiet))

  function renderTooltip(i: number) {
    return (
      <div {...stylex.props(styles.tooltip)}>
        <div {...stylex.props(styles.tooltipTitle)}>{titles[i]}</div>
        {series.map((s) => (
          <div key={s.name} {...stylex.props(styles.tooltipRow)}>
            <span {...stylex.props(styles.key, s.quiet && styles.keyQuiet)} />
            <strong>{Math.round(at(s.values, i))}</strong> {s.name}
          </div>
        ))}
        {details.map((d) => (
          <div key={d.name} {...stylex.props(styles.tooltipRow)}>
            <span {...stylex.props(styles.keyGap)} />
            <strong>{d.values[i]}</strong> {d.name}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div>
      {(series.length > 1 || marks) && (
        <div {...stylex.props(styles.legend)}>
          {series.map((s) => (
            <span key={s.name} {...stylex.props(styles.legendItem)}>
              <span {...stylex.props(styles.key, s.quiet && styles.keyQuiet)} />
              {s.name}
            </span>
          ))}
          {marks?.values.some((n) => n > 0) && (
            <span {...stylex.props(styles.legendItem)}>
              <svg width={10} height={10} aria-hidden>
                <Cross x={5} y={5} />
              </svg>
              {capitalize(marks.name)}
            </span>
          )}
        </div>
      )}
      <ResponsiveContainer width="100%" height={HEIGHT}>
        <Chart data={data} margin={{ top: 8, right: 20, bottom: 0, left: 0 }} title={label}>
          <CartesianGrid vertical={false} stroke={colors.border} />
          <XAxis
            dataKey="i"
            tickFormatter={(i: number) => ticks[i] ?? ''}
            tick={axisText}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis
            width={44}
            tick={axisText}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            niceTicks="snap125"
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: colors.muted }}
            content={({ active, label: i }) =>
              active && typeof i === 'number' && i < titles.length ? renderTooltip(i) : null
            }
          />
          {lines.map((s) => (
            <Line
              key={s.dataKey}
              dataKey={s.dataKey}
              name={s.name}
              type="linear"
              stroke={s.quiet ? colors.muted : colors.accent}
              strokeOpacity={s.quiet ? 0.6 : 1}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              // A single result has no line to draw, so show it as a dot.
              dot={
                marks && !s.quiet
                  ? ({ cx, cy, index, key }) =>
                      cx === undefined || cy === undefined ? null : at(marks.values, index) > 0 ? (
                        <Cross key={key} x={cx} y={cy} />
                      ) : data.length === 1 ? (
                        <circle key={key} cx={cx} cy={cy} r={5} fill={colors.accent} />
                      ) : null
                  : data.length === 1 && { r: 5, fill: s.quiet ? colors.muted : colors.accent, strokeWidth: 0 }
              }
              activeDot={{
                r: 5,
                fill: s.quiet ? colors.muted : colors.accent,
                stroke: colors.background,
                strokeWidth: 2,
              }}
              isAnimationActive={false}
            />
          ))}
        </Chart>
      </ResponsiveContainer>
      <details {...stylex.props(styles.details)}>
        <summary {...stylex.props(styles.summary)}>Show as a table</summary>
        <div {...stylex.props(styles.tableScroll)}>
          <table {...stylex.props(styles.table)}>
            <thead>
              <tr>
                <th {...stylex.props(styles.cell, styles.first)}>Point</th>
                {[...series, ...details].map((s) => (
                  <th key={s.name} {...stylex.props(styles.cell)}>
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {titles.map((title, i) => (
                <tr key={i}>
                  <td {...stylex.props(styles.cell, styles.first)}>{title}</td>
                  {[...series, ...details].map((s) => (
                    <td key={s.name} {...stylex.props(styles.cell)}>
                      {Math.round(at(s.values, i))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

const Cross = ({ x, y }: { x: number; y: number }) => (
  <path
    d={`M${x - 4} ${y - 4}l8 8m0 -8l-8 8`}
    fill="none"
    stroke={colors.error}
    strokeWidth={2}
    strokeLinecap="round"
  />
)

const styles = stylex.create({
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: space[4],
    marginBottom: space[2],
    fontSize: font.sm,
    color: colors.muted,
  },
  legendItem: { display: 'inline-flex', alignItems: 'center', gap: space[2] },
  key: { flexShrink: 0, width: 14, height: 2, borderRadius: 1, backgroundColor: colors.accent },
  keyQuiet: { backgroundColor: colors.muted, opacity: 0.6 },
  keyGap: { flexShrink: 0, width: 14 },
  tooltip: {
    padding: space[3],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    fontSize: font.sm,
    whiteSpace: 'nowrap',
  },
  tooltipTitle: { color: colors.muted, fontSize: font.xs },
  tooltipRow: { display: 'flex', alignItems: 'center', gap: space[2] },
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
