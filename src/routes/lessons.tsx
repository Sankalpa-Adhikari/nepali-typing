import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Star } from 'lucide-react'
import { buttonStyles } from '../components/button-styles'
import { LessonRoad } from '../components/LessonRoad'
import { Stars } from '../components/Stars'
import { PageTitle } from '../components/ui'
import { keycap } from '../nepali/layout'
import { type Lesson, lessons, units } from '../nepali/lessons'
import { lessonsStore } from '../storage/practice'
import { useStore } from '../storage/store'
import { type Attempt, firstNotPassed, isPassed, PASS_ACCURACY, starAccuracy, starsOf } from '../test/lesson-progress'
import { shownAccuracy } from '../test/stats'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { at } from '../util'

export const Route = createFileRoute('/lessons')({ component: LessonsPage })

/** Lessons in a row on a wide screen. */
const COLUMNS = 4

/** Where each lesson goes on a wide screen. Every second row runs backwards, so that the path never jumps. */
const places = units.flatMap((unit, u) => {
  const rowsBefore = units.slice(0, u).reduce((sum, { lessons }) => sum + Math.ceil(lessons.length / COLUMNS), 0)
  return unit.lessons.map((_, i) => {
    const row = Math.floor(i / COLUMNS)
    const step = i % COLUMNS
    const pathRow = rowsBefore + row
    return { pathRow, row: row + 1, column: pathRow % 2 ? COLUMNS - step : step + 1 }
  })
})
const pathRows = places.map(({ pathRow }) => pathRow)

function LessonsPage() {
  const progress = useStore(lessonsStore)
  const next = firstNotPassed(progress)
  const passed = lessons.filter(({ id }) => isPassed(progress[id])).length

  return (
    <>
      <div {...stylex.props(styles.top)}>
        <PageTitle
          note={`Learn the Romanized layout a few keys at a time. ${PASS_ACCURACY}% accuracy passes a lesson and earns a star, ${starAccuracy[1]}% two and ${starAccuracy[2]}% three. If you know some keys already, start anywhere.`}
        >
          Lessons
        </PageTitle>
        <div {...stylex.props(styles.overall)}>
          {next && (
            <Link
              to="/"
              search={{ mode: 'lesson', amount: next.id }}
              {...stylex.props(buttonStyles.base, buttonStyles.primary)}
            >
              {passed === 0 ? 'Start' : 'Continue'} with lesson {lessons.indexOf(next) + 1}
            </Link>
          )}
          <div aria-hidden {...stylex.props(styles.track)}>
            <div {...stylex.props(styles.fill(`${(passed / lessons.length) * 100}%`))} />
          </div>
          <span>
            {passed} of {lessons.length} passed
          </span>
        </div>
      </div>
      <div {...stylex.props(styles.area)}>
        {units.map((unit, u) => {
          const stars = unit.lessons.reduce((sum, { id }) => sum + starsOf(progress[id]), 0)
          return (
            <section key={unit.title} {...stylex.props(styles.unit)}>
              <div {...stylex.props(styles.unitTop)}>
                <div>
                  <span {...stylex.props(styles.unitNumber)}>Unit {u + 1}</span>
                  <h2 {...stylex.props(styles.unitTitle)}>{unit.title}</h2>
                </div>
                <span {...stylex.props(styles.unitStars)}>
                  <Star size={16} aria-hidden {...stylex.props(styles.unitStar)} />
                  {stars} of {unit.lessons.length * starAccuracy.length} stars
                </span>
              </div>
              <ol start={lessons.indexOf(at(unit.lessons, 0)) + 1} {...stylex.props(styles.path)}>
                {unit.lessons.map((lesson) => {
                  const { row, column } = at(places, lessons.indexOf(lesson))
                  return (
                    <li key={lesson.id} {...stylex.props(styles.place(row, column))}>
                      <PathLesson
                        lesson={lesson}
                        best={progress[lesson.id]}
                        next={lesson === next}
                        fresh={passed === 0}
                      />
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
        <LessonRoad
          node={NODE}
          rows="(min-width: 900px)"
          rowOf={pathRows}
          passed={lessons.map(({ id }) => isPassed(progress[id]))}
        />
      </div>
    </>
  )
}

type PathProps = { lesson: Lesson; best: Attempt | undefined; next: boolean; fresh: boolean }

/** `next` is the lesson to go on with, and `fresh` means that none has been passed. */
function PathLesson({ lesson, best, next, fresh }: PathProps) {
  return (
    <Link
      to="/"
      search={{ mode: 'lesson', amount: lesson.id }}
      {...stylex.props(styles.lesson, stylex.defaultMarker())}
    >
      <span
        lang="ne"
        aria-hidden
        {...stylex.props(styles.node, next && styles.nodeNext, isPassed(best) && styles.nodePassed)}
      >
        {iconOf(lesson)}
      </span>
      <span {...stylex.props(styles.about)}>
        {next && <span {...stylex.props(styles.tag)}>{fresh ? 'Start here' : 'Continue'}</span>}
        <span {...stylex.props(styles.title)}>
          <span {...stylex.props(styles.number)}>{lessons.indexOf(lesson) + 1}.</span> {lesson.title}
        </span>
        <span {...stylex.props(styles.best)}>
          <Stars count={starsOf(best)} />
          {best && ` ${shownAccuracy(best.accuracy)}%, ${Math.round(best.wpm)} WPM`}
        </span>
      </span>
    </Link>
  )
}

const iconOf = ({ icon, patterns, chars }: Lesson): string => icon ?? patterns?.[0] ?? keycap(at([...chars], 0))

const NODE = 72
const styles = stylex.create({
  top: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: space[8],
    marginBottom: { default: space[6], [media.wide]: 0 },
  },
  overall: {
    display: 'grid',
    gap: space[3],
    width: { default: '100%', [media.wide]: 240 },
    fontSize: font.sm,
    color: colors.muted,
  },
  track: { height: 10, borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.surface },
  fill: (width: string) => ({ width, height: '100%', borderRadius: radius.full, backgroundColor: colors.accent }),
  area: { position: 'relative' },
  unit: {
    width: '100%',
    maxWidth: { default: 640, [media.wide]: 'none' },
    marginInline: 'auto',
    marginBottom: space[6],
    padding: { default: space[4], [media.wide]: space[8] },
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  // Clear of the road from the unit before: beside it, or between its two sides on a wide screen.
  unitTop: {
    display: 'grid',
    justifyItems: { default: 'start', [media.wide]: 'center' },
    rowGap: space[2],
    marginLeft: { default: 88, [media.wide]: 0 },
    textAlign: { default: 'start', [media.wide]: 'center' },
  },
  unitNumber: { fontSize: font.sm, fontWeight: 600, color: colors.accent },
  unitTitle: { margin: 0, fontSize: font.lg, fontWeight: 650, lineHeight: 1.3 },
  unitStars: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space[2],
    paddingInline: space[3],
    paddingBlock: space[1],
    borderRadius: radius.full,
    backgroundColor: colors.background,
    fontSize: font.sm,
    fontVariantNumeric: 'tabular-nums',
    color: colors.muted,
  },
  unitStar: { color: colors.accent, fill: colors.accent },
  // One column on a small screen, or rows across a wide one.
  path: {
    display: 'grid',
    gridTemplateColumns: { default: 'minmax(0, 1fr)', [media.wide]: `repeat(${COLUMNS}, minmax(0, 1fr))` },
    columnGap: 0,
    rowGap: { default: space[5], [media.wide]: space[8] },
    margin: 0,
    marginTop: { default: space[5], [media.wide]: space[8] },
    padding: 0,
    listStyle: 'none',
  },
  place: (row: number, column: number) => ({
    gridRow: { default: 'auto', [media.wide]: row },
    gridColumn: { default: 'auto', [media.wide]: column },
  }),
  // Above the road.
  lesson: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    flexDirection: { default: 'row', [media.wide]: 'column' },
    alignItems: 'center',
    gap: space[4],
    width: 'fit-content',
    maxWidth: { default: 'none', [media.wide]: 220 },
    marginInline: { default: 0, [media.wide]: 'auto' },
    borderRadius: radius.lg,
    color: colors.foreground,
    textDecoration: 'none',
  },
  node: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: NODE,
    height: NODE,
    borderRadius: radius.full,
    fontSize: '1.75rem',
    fontWeight: 600,
    lineHeight: 1,
    color: colors.muted,
    backgroundColor: colors.background,
    // A raised edge, which the node sinks into under the mouse.
    boxShadow: {
      default: `0 6px 0 ${colors.border}`,
      [stylex.when.ancestor(':hover')]: `0 2px 0 ${colors.border}`,
    },
    transform: { default: 'none', [stylex.when.ancestor(':hover')]: 'translateY(4px)' },
    transitionProperty: 'transform, box-shadow',
    transitionDuration: { default: '100ms', [media.reducedMotion]: '0s' },
  },
  nodeNext: { color: colors.accent, outline: `4px solid ${colors.accent}`, outlineOffset: -4 },
  nodePassed: {
    color: colors.accentForeground,
    backgroundColor: colors.accent,
    boxShadow: {
      default: `0 6px 0 color-mix(in oklab, ${colors.accent} 70%, black)`,
      [stylex.when.ancestor(':hover')]: `0 2px 0 color-mix(in oklab, ${colors.accent} 70%, black)`,
    },
  },
  about: {
    display: 'grid',
    justifyItems: { default: 'start', [media.wide]: 'center' },
    gap: space[1],
    textAlign: { default: 'start', [media.wide]: 'center' },
  },
  // On a wide screen it sits on top of the node, so that the titles stay in line.
  tag: {
    position: { default: 'static', [media.wide]: 'absolute' },
    top: -14,
    left: '50%',
    transform: { default: 'none', [media.wide]: 'translateX(-50%)' },
    whiteSpace: 'nowrap',
    paddingInline: space[3],
    paddingBlock: 2,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    color: colors.accentForeground,
    fontSize: font.xs,
    fontWeight: 600,
  },
  title: { fontWeight: 600 },
  number: { color: colors.muted, fontWeight: 400 },
  best: { fontSize: font.sm, color: colors.muted, fontVariantNumeric: 'tabular-nums' },
})
