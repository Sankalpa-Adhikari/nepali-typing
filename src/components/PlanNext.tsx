import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import type { Step } from '../test/plan'
import { colors, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'
import { focusOnMount } from './focus-on-mount'

/** On a result, while the daily plan is under way: the way to its next step. */
export function PlanNext({ next }: { next: Step | undefined }) {
  return (
    <div {...stylex.props(styles.row)}>
      {next ? (
        <Link to="/" search={next.search} ref={focusOnMount} {...stylex.props(buttonStyles.base, buttonStyles.primary)}>
          Continue: {next.title}
        </Link>
      ) : (
        <Link to="/practice" ref={focusOnMount} {...stylex.props(buttonStyles.base, buttonStyles.primary)}>
          Back to practice
        </Link>
      )}
      <span {...stylex.props(styles.note)}>{next ? "Next in today's plan" : "Today's plan is done."}</span>
    </div>
  )
}

const styles = stylex.create({
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space[4] },
  note: { color: colors.muted },
})
