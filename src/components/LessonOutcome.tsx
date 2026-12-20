import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { lessons, PASS_ACCURACY } from '../nepali/lessons'
import { findLesson } from '../test/config'
import { colors, font, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'
import { focusOnMount } from './focus-on-mount'

/** Whether a lesson was passed, and where to go from there. */
export function LessonOutcome({ lessonId, accuracy }: { lessonId: string; accuracy: number }) {
  const next = lessons[lessons.indexOf(findLesson(lessonId)) + 1]
  const passed = accuracy >= PASS_ACCURACY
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
        {!passed
          ? `Not passed yet. Reach ${PASS_ACCURACY}% accuracy; slow down if you need to, as speed doesn't count here.`
          : next
            ? `Lesson passed. Next: ${next.title}.`
            : 'Lesson passed. That was the last one: you now know the whole layout.'}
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
