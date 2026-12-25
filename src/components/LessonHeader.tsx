import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { isJoiner, keycap, strokeName } from '../nepali/layout'
import { type Lesson, lessons } from '../nepali/lessons'
import { colors, font, media, radius, space } from '../tokens.stylex'

/** Shown above a lesson in place of the test options: what's new, and where the keys are. */
export function LessonHeader({ lesson }: { lesson: Lesson }) {
  const chars = [...new Set(lesson.alphabet?.join('') ?? lesson.chars)].filter((char) => !isJoiner(char))
  return (
    <div {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.line)}>
        <h1 {...stylex.props(styles.title)}>
          {lessons.indexOf(lesson) + 1}. {lesson.title}
        </h1>
        {chars.length > 0 && (
          <ul aria-label="New keys" {...stylex.props(styles.keys)}>
            {chars.map((char) => (
              <li key={char} {...stylex.props(styles.key)}>
                <span lang="ne" {...stylex.props(styles.char)}>
                  {keycap(char)}
                </span>
                {strokeName(char, ' ')}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div {...stylex.props(styles.line)}>
        <p {...stylex.props(styles.note)}>{lesson.note}</p>
        <Link to="/lessons" {...stylex.props(styles.back)}>
          All lessons
        </Link>
      </div>
    </div>
  )
}

const styles = stylex.create({
  header: { display: 'grid', gap: space[1], gridTemplateColumns: 'minmax(0, 1fr)' },
  /** The title or the description on the left, and what goes with it on the right. */
  line: {
    display: 'flex',
    flexWrap: { default: 'nowrap', [media.narrow]: 'wrap' },
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space[4],
    rowGap: space[1],
  },
  back: { fontSize: font.sm, whiteSpace: 'nowrap', color: colors.accent },
  title: { margin: 0, fontSize: font.lg, fontWeight: 650 },
  note: { margin: 0, color: colors.muted },
  keys: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: { default: 'flex-end', [media.narrow]: 'flex-start' },
    gap: space[1],
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  key: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: 6,
    paddingInline: 6,
    paddingBlock: 2,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    fontSize: font.sm,
    color: colors.muted,
  },
  char: { fontSize: font.lg, lineHeight: 1.4, color: colors.foreground },
})
