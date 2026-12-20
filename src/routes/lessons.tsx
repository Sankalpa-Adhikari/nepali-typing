import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import { buttonStyles } from '../components/button-styles'
import { PageTitle } from '../components/ui'
import { isJoiner, keycap } from '../nepali/layout'
import { type Lesson, lessons } from '../nepali/lessons'
import { lessonsStore } from '../storage/practice'
import { useStore } from '../storage/store'
import { firstNotPassed, isPassed, PASS_ACCURACY } from '../test/lesson-progress'
import { shownAccuracy } from '../test/stats'
import { colors, font, media, radius, space } from '../tokens.stylex'

export const Route = createFileRoute('/lessons')({ component: LessonsPage })

function LessonsPage() {
  const progress = useStore(lessonsStore)
  const next = firstNotPassed(progress)
  const passed = lessons.filter(({ id }) => isPassed(progress[id])).length

  return (
    <>
      <div {...stylex.props(styles.top)}>
        <PageTitle
          note={`Learn the Romanized layout a few keys at a time. ${PASS_ACCURACY}% accuracy passes a lesson. If you know some keys already, start anywhere.`}
        >
          Lessons
        </PageTitle>
        {next && (
          <Link
            to="/"
            search={{ mode: 'lesson', amount: next.id }}
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
          >
            {passed === 0 ? 'Start' : 'Continue'} with lesson {lessons.indexOf(next) + 1}
          </Link>
        )}
      </div>
      <p {...stylex.props(styles.count)}>
        {passed} of {lessons.length} passed
      </p>
      <ol {...stylex.props(styles.list)}>
        {lessons.map((lesson, i) => {
          const best = progress[lesson.id]
          return (
            <li key={lesson.id}>
              <Link
                to="/"
                search={{ mode: 'lesson', amount: lesson.id }}
                {...stylex.props(styles.lesson, lesson === next && styles.next)}
              >
                <span {...stylex.props(styles.number, isPassed(best) && styles.numberPassed)}>
                  {isPassed(best) ? <Check size={16} aria-label={`Lesson ${i + 1}, passed`} /> : i + 1}
                </span>
                <span {...stylex.props(styles.title)}>{lesson.title}</span>
                <span lang="ne" {...stylex.props(styles.chars)}>
                  {preview(lesson)}
                </span>
                <span {...stylex.props(styles.best)}>
                  {best ? `${shownAccuracy(best.accuracy)}%, ${Math.round(best.wpm)} WPM` : 'Not started'}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </>
  )
}

function preview({ chars, patterns }: Lesson): string {
  const items = patterns ?? [...chars].filter((char) => !isJoiner(char)).map(keycap)
  return items.slice(0, 10).join(' ')
}

const styles = stylex.create({
  top: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: space[4],
  },
  count: { marginTop: space[4], marginBottom: space[2], fontSize: font.sm, color: colors.muted },
  list: { margin: 0, padding: 0, listStyle: 'none' },
  lesson: {
    display: 'grid',
    gridTemplateColumns: {
      default: '28px minmax(0, 1fr) minmax(0, 1fr) 130px',
      [media.narrow]: '28px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: space[4],
    paddingBlock: space[3],
    paddingInline: space[2],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
    color: colors.foreground,
    textDecoration: 'none',
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
  },
  next: { backgroundColor: { default: colors.surface, ':hover': colors.surface }, borderRadius: radius.md },
  number: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    borderRadius: radius.full,
    fontSize: font.sm,
    color: colors.muted,
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
  },
  numberPassed: { color: colors.accentForeground, backgroundColor: colors.accent, boxShadow: 'none' },
  title: { fontWeight: 600 },
  chars: { display: { default: 'block', [media.narrow]: 'none' }, color: colors.muted },
  best: { textAlign: 'right', fontSize: font.sm, color: colors.muted, fontVariantNumeric: 'tabular-nums' },
})
