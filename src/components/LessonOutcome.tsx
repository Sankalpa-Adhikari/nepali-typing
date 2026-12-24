import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { lessonsStore } from '../storage/practice'
import { useStore } from '../storage/store'
import { isPassed, nextLesson, PASS_ACCURACY, starAccuracy, starsOf } from '../test/lesson-progress'
import { colors, font, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'
import { focusOnMount } from './focus-on-mount'
import { Stars } from './Stars'

/** Whether a lesson was passed, and where to go from there. */
export function LessonOutcome({
  lessonId,
  accuracy,
  quiet = false,
}: {
  lessonId: string
  accuracy: number
  /** Something else is the way to go on. */
  quiet?: boolean
}) {
  const progress = useStore(lessonsStore)
  const next = nextLesson(progress, lessonId)
  const passed = isPassed({ accuracy })
  const verdict = passed
    ? next
      ? `Lesson passed. Next: ${next.title}.`
      : 'Lesson passed. You have now passed them all: you know the whole layout.'
    : isPassed(progress[lessonId])
      ? `Below ${PASS_ACCURACY}% this time. You've already passed this lesson.`
      : `Not passed yet. Reach ${PASS_ACCURACY}% accuracy; slow down if you need to, as speed doesn't count here.`
  const best = starsOf(progress[lessonId])
  const nextStar = starAccuracy[best]
  const again = (
    <Link
      to="/"
      search={{ mode: 'lesson', amount: lessonId }}
      ref={passed || quiet ? undefined : focusOnMount}
      {...stylex.props(buttonStyles.base, passed || quiet ? buttonStyles.quiet : buttonStyles.primary)}
    >
      Repeat lesson
    </Link>
  )
  return (
    <div>
      <p role="status" {...stylex.props(styles.verdict)}>
        {verdict}
      </p>
      {passed && (
        <p {...stylex.props(styles.stars)}>
          <Stars count={starsOf({ accuracy })} size={28} />
          {nextStar && `Reach ${nextStar}% for your ${best === 1 ? 'second' : 'third'} star.`}
        </p>
      )}
      <div {...stylex.props(styles.actions)}>
        {!passed && again}
        {passed && (
          <Link
            to="/"
            search={next && { mode: 'lesson', amount: next.id }}
            ref={quiet ? undefined : focusOnMount}
            {...stylex.props(buttonStyles.base, quiet ? buttonStyles.quiet : buttonStyles.primary)}
          >
            {next ? 'Next lesson' : 'Take a test'}
          </Link>
        )}
        {passed && again}
        <Link to="/lessons" {...stylex.props(buttonStyles.base, buttonStyles.quiet)}>
          All lessons
        </Link>
      </div>
    </div>
  )
}

const styles = stylex.create({
  verdict: { marginTop: 0, marginBottom: space[4], fontSize: font.base, color: colors.foreground },
  stars: {
    display: 'flex',
    alignItems: 'center',
    gap: space[3],
    marginTop: 0,
    marginBottom: space[4],
    fontSize: font.sm,
    color: colors.muted,
  },
  actions: { display: 'flex', flexWrap: 'wrap', gap: space[3] },
})
