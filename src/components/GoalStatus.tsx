import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { Flame } from 'lucide-react'
import { daysStore } from '../storage/results'
import { settingsStore } from '../storage/settings'
import { useStore } from '../storage/store'
import { dateOf, streaks } from '../test/days'
import { goals } from '../test/rewards'
import { useToday } from '../test/useToday'
import { colors, font, media, space } from '../tokens.stylex'

const SIZE = 30
const STROKE = 3
const RADIUS = (SIZE - STROKE) / 2
const AROUND = 2 * Math.PI * RADIUS

/** The streak, and today's XP as a ring that closes when the goal is reached. */
export function GoalStatus() {
  const days = useStore(daysStore)
  const goal = goals[useStore(settingsStore).dailyGoal]
  const key = useToday()
  const today = days[key]
  const xp = today?.xp ?? 0
  const { current } = streaks(days, dateOf(key))
  const label = [`Streak: ${current} ${current === 1 ? 'day' : 'days'}`, goal > 0 && `today: ${xp} of ${goal} XP`]
    .filter(Boolean)
    .join(', ')

  return (
    <Link to="/history" aria-label={label} title={label} {...stylex.props(styles.status)}>
      <span {...stylex.props(styles.ring)}>
        {goal > 0 && (
          <svg width={SIZE} height={SIZE} aria-hidden {...stylex.props(styles.circles)}>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeWidth={STROKE} {...stylex.props(styles.track)} />
            {xp > 0 && (
              <circle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                strokeWidth={STROKE}
                strokeDasharray={AROUND}
                strokeDashoffset={AROUND * (1 - Math.min(1, xp / goal))}
                {...stylex.props(styles.done)}
              />
            )}
          </svg>
        )}
        <Flame size={16} aria-hidden {...stylex.props(styles.flame, today && styles.lit)} />
      </span>
      <span {...stylex.props(styles.streak)}>{current}</span>
      {goal > 0 && (
        <span {...stylex.props(styles.xp)}>
          {xp}/{goal} XP
        </span>
      )}
    </Link>
  )
}

const styles = stylex.create({
  status: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: { default: space[2], [media.narrow]: space[1] },
    fontSize: font.sm,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    color: colors.foreground,
    textDecoration: 'none',
  },
  ring: { position: 'relative', display: 'grid', placeItems: 'center', width: SIZE, height: SIZE },
  circles: { position: 'absolute', inset: 0, transform: 'rotate(-90deg)' },
  track: { fill: 'none', stroke: colors.border },
  done: { fill: 'none', stroke: colors.accent, strokeLinecap: 'round' },
  flame: { color: colors.muted },
  lit: { color: colors.accent, fill: colors.accent },
  streak: { fontWeight: 600 },
  xp: { display: { default: 'inline', [media.narrow]: 'none' }, color: colors.muted },
})
