import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { isJoiner, keycap, strokeForChar } from '../nepali/layout'
import { type Lesson, lessons } from '../nepali/lessons'
import { colors, font, radius, space } from '../tokens.stylex'

/** Shown above a lesson in place of the test options: what's new, and where the keys are. */
export function LessonHeader({ lesson }: { lesson: Lesson }) {
  const chars = [...new Set(lesson.alphabet?.join('') ?? lesson.chars)].filter((char) => !isJoiner(char))
  return (
    <div {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.top)}>
        <h1 {...stylex.props(styles.title)}>
          {lessons.indexOf(lesson) + 1}. {lesson.title}
        </h1>
        <Link to="/lessons" {...stylex.props(styles.back)}>
          All lessons
        </Link>
      </div>
      <p {...stylex.props(styles.note)}>{lesson.note}</p>
      {chars.length > 0 && (
        <ul aria-label="New keys" {...stylex.props(styles.keys)}>
          {chars.map((char) => {
            const stroke = strokeForChar(char)
            return (
              <li key={char} {...stylex.props(styles.key)}>
                <span lang="ne" {...stylex.props(styles.char)}>
                  {keycap(char)}
                </span>
                {stroke && `${stroke.shift ? 'Shift ' : ''}${stroke.key.latin.toUpperCase()}`}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const styles = stylex.create({
  header: { display: 'grid', justifyItems: 'center', gap: space[1], textAlign: 'center' },
  top: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', columnGap: space[4] },
  back: { fontSize: font.sm, color: colors.accent },
  title: { margin: 0, fontSize: font.lg, fontWeight: 650 },
  note: { margin: 0, maxWidth: '90ch', color: colors.muted },
  keys: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space[2],
    margin: 0,
    marginTop: space[1],
    padding: 0,
    listStyle: 'none',
  },
  key: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: space[2],
    paddingInline: space[3],
    paddingBlock: space[1],
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    fontSize: font.sm,
    color: colors.muted,
  },
  char: { fontSize: font.lg, lineHeight: 1.4, color: colors.foreground },
})
