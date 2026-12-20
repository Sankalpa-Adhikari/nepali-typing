import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { lessonsStore } from '../storage/practice'
import { useStore } from '../storage/store'
import { isPassed, nextLesson, PASS_ACCURACY } from '../test/lesson-progress'
import { colors, font, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'
import { focusOnMount } from './focus-on-mount'

/** Whether a lesson was passed, and where to go from there. */
export function LessonOutcome({ lessonId, accuracy }: { lessonId: string; accuracy: number }) {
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
  const again = (
    <Link
      to="/"
      search={{ mode: 'lesson', amount: lessonId }}
      ref={passed ? undefined : focusOnMount}
      {...stylex.props(buttonStyles.base, passed ? buttonStyles.quiet : buttonStyles.primary)}
    >
      Repeat lesson
    </Link>
  )
  return (
    <div>
      <p role="status" {...stylex.props(styles.verdict)}>
        {verdict}
      </p>
      <div {...stylex.props(styles.actions)}>
        {!passed && again}
        {passed && (
          <Link
            to="/"
            search={next && { mode: 'lesson', amount: next.id }}
            ref={focusOnMount}
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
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
  actions: { display: 'flex', flexWrap: 'wrap', gap: space[3] },
})
