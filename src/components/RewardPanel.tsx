import * as stylex from '@stylexjs/stylex'
import { Flame, Target } from 'lucide-react'
import { type CSSProperties, useEffect, useState } from 'react'
import type { Reward } from '../test/rewards'
import { colors, font, media, radius, space } from '../tokens.stylex'

const COUNT_MS = 900

/** The latest result celebrated, so that coming back to it doesn't do it again. */
let celebrated: string | undefined

/** What a test earned, counted up the first time it's shown. */
export function RewardPanel({ resultId, reward }: { resultId: string; reward: Reward }) {
  const [celebrate] = useState(
    () => celebrated !== resultId && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    celebrated = resultId
  }, [resultId])
  const part = useCountUp(celebrate)

  const { total, before, goal, goalReached, streak } = reward
  const parts = [
    `${reward.typing} for typing`,
    reward.accuracy > 0 && `${reward.accuracy} for accuracy`,
    reward.stars > 0 && `${reward.stars} for ${reward.newStars === 1 ? 'a new star' : `${reward.newStars} new stars`}`,
  ].filter(Boolean)
  const today = before + total

  return (
    <section aria-label="Reward" {...stylex.props(styles.panel)}>
      <div {...stylex.props(styles.row)}>
        {/* Only the end of the count is read out. */}
        <strong aria-hidden {...stylex.props(styles.total)}>
          +{Math.round(total * part)} XP
        </strong>
        <span {...stylex.props(styles.hidden)}>{total} XP earned</span>
        <span {...stylex.props(styles.parts)}>{parts.join(', ')}</span>
        {goalReached && (
          <span {...stylex.props(styles.badge)}>
            <Target size={15} aria-hidden /> Daily goal reached
          </span>
        )}
        {streak !== undefined && (
          <span {...stylex.props(styles.badge)}>
            <Flame size={15} aria-hidden /> {streak === 1 ? 'Streak started' : `${streak} days in a row`}
          </span>
        )}
      </div>
      {goal > 0 && (
        <div {...stylex.props(styles.goal)}>
          <div
            role="progressbar"
            aria-label="Daily goal"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(today, goal)}
            aria-valuetext={`${today} of ${goal} XP`}
            {...stylex.props(styles.track)}
          >
            <div {...stylex.props(styles.fill(`${Math.min(100, ((before + total * part) / goal) * 100)}%`))} />
          </div>
          <span aria-hidden {...stylex.props(styles.parts)}>
            {today} of {goal} XP today
          </span>
        </div>
      )}
      {celebrate && (reward.firstPass || reward.allStars || goalReached) && <Confetti />}
    </section>
  )
}

/** Goes from 0 to 1, slowing down at the end. Always 1 without the animation. */
function useCountUp(animate: boolean): number {
  const [part, setPart] = useState(animate ? 0 : 1)
  useEffect(() => {
    if (!animate) return
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const time = Math.min(1, Math.max(0, now - start) / COUNT_MS)
      setPart(1 - (1 - time) ** 3)
      if (time < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [animate])
  return part
}

const PIECES = 48
/** Spreads the pieces without chance: a number from 0 to 1 for each. */
const spread = (i: number, step: number) => (i * step) % 1

function Confetti() {
  return (
    <div aria-hidden data-confetti {...stylex.props(styles.confetti)}>
      {Array.from({ length: PIECES }, (_, i) => (
        <span
          key={i}
          {...stylex.props(styles.piece, pieceColors[`color${(i % 3) as 0 | 1 | 2}`])}
          style={
            {
              '--x': `${(spread(i, 0.618) - 0.5) * 90}vw`,
              '--up': `${-8 - spread(i, 0.377) * 22}vh`,
              '--turn': `${360 + spread(i, 0.731) * 720}deg`,
              animationDelay: `${spread(i, 0.271) * 200}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

const burst = stylex.keyframes({
  '0%': { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
  '30%': { transform: 'translate(calc(var(--x) * 0.6), var(--up)) rotate(calc(var(--turn) * 0.3))', opacity: 1 },
  '100%': { transform: 'translate(var(--x), 60vh) rotate(var(--turn))', opacity: 0 },
})

const pieceColors = stylex.create({
  color0: { backgroundColor: colors.accent },
  color1: { backgroundColor: colors.error },
  color2: { backgroundColor: `color-mix(in oklab, ${colors.accent} 50%, ${colors.foreground})` },
})

const styles = stylex.create({
  panel: {
    display: 'grid',
    gap: space[3],
    paddingBlock: space[4],
    paddingInline: space[5],
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: space[4], rowGap: space[2] },
  total: { fontSize: font.xl, lineHeight: 1.25, color: colors.accent, fontVariantNumeric: 'tabular-nums' },
  parts: { fontSize: font.sm, color: colors.muted, fontVariantNumeric: 'tabular-nums' },
  hidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space[2],
    paddingInline: space[3],
    paddingBlock: space[1],
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    color: colors.accentForeground,
    fontSize: font.sm,
    fontWeight: 600,
  },
  goal: { display: 'flex', alignItems: 'center', gap: space[4], whiteSpace: 'nowrap' },
  track: { flexGrow: 1, height: 10, borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.border },
  fill: (width: string) => ({ width, height: '100%', borderRadius: radius.full, backgroundColor: colors.accent }),
  // Over the page, but never in the way of a click.
  confetti: {
    position: 'fixed',
    inset: 0,
    zIndex: 10,
    overflow: 'hidden',
    pointerEvents: 'none',
    display: { default: 'block', [media.reducedMotion]: 'none' },
  },
  piece: {
    position: 'absolute',
    top: '35%',
    left: '50%',
    width: 8,
    height: 13,
    borderRadius: 2,
    animationName: burst,
    animationDuration: '1800ms',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
})
