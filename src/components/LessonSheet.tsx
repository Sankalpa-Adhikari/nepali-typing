import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { type Lesson, lessons, units } from '../nepali/lessons'
import { lessonsStore } from '../storage/practice'
import { useStore } from '../storage/store'
import { isPassed, starsOf } from '../test/lesson-progress'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'
import { Stars } from './Stars'

/** All of the lessons at the side of the window, to pick another one without leaving the test. Open while mounted. */
export function LessonSheet({ current, onClose }: { current: Lesson; onClose: () => void }) {
  const progress = useStore(lessonsStore)
  const dialog = useRef<HTMLDialogElement>(null)
  const currentLink = useRef<HTMLAnchorElement>(null)
  const id = useId()
  const close = () => dialog.current?.close()

  useEffect(() => {
    dialog.current?.showModal()
    currentLink.current?.focus({ preventScroll: true })
    currentLink.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onClose={onClose}
      // The content covers the whole sheet, so a click on the dialog itself is beside it.
      onClick={(event) => event.target === event.currentTarget && close()}
      {...stylex.props(styles.sheet)}
    >
      <div {...stylex.props(styles.content)}>
        <div {...stylex.props(styles.top)}>
          <div>
            <h2 id={id} {...stylex.props(styles.title)}>
              All lessons
            </h2>
            <span {...stylex.props(styles.passed)}>
              {lessons.filter((lesson) => isPassed(progress[lesson.id])).length} of {lessons.length} passed
            </span>
          </div>
          <button
            type="button"
            aria-label="Close"
            title="Close"
            onClick={close}
            {...stylex.props(buttonStyles.base, buttonStyles.icon)}
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        {units.map((unit, u) => (
          <section key={unit.title} {...stylex.props(styles.unit)}>
            <h3 {...stylex.props(styles.unitTitle)}>
              Unit {u + 1}: {unit.title}
            </h3>
            <ul {...stylex.props(styles.list)}>
              {unit.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    ref={lesson === current ? currentLink : undefined}
                    to="/"
                    search={{ mode: 'lesson', amount: lesson.id }}
                    replace
                    aria-current={lesson === current ? 'true' : undefined}
                    onClick={close}
                    {...stylex.props(styles.lesson, lesson === current && styles.current)}
                  >
                    <span {...stylex.props(styles.number)}>{lessons.indexOf(lesson) + 1}.</span>
                    <span {...stylex.props(styles.name)}>{lesson.title}</span>
                    <Stars count={starsOf(progress[lesson.id])} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  )
}

const slideIn = stylex.keyframes({ from: { transform: 'translateX(100%)' }, to: { transform: 'none' } })

const styles = stylex.create({
  sheet: {
    width: '100%',
    maxWidth: 420,
    height: '100dvh',
    maxHeight: 'none',
    margin: 0,
    marginLeft: 'auto',
    padding: 0,
    borderWidth: 0,
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    backgroundColor: colors.background,
    color: colors.foreground,
    boxShadow: '0 0 24px rgb(0 0 0 / 0.25)',
    animationName: { default: slideIn, [media.reducedMotion]: 'none' },
    animationDuration: '180ms',
    animationTimingFunction: 'ease-out',
    '::backdrop': { backgroundColor: 'rgb(0 0 0 / 0.5)' },
  },
  content: { minHeight: '100%', paddingInline: space[4], paddingBottom: space[6] },
  // Stays in view, so that the close button is always at hand.
  top: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInline: space[2],
    paddingBlock: space[3],
    backgroundColor: colors.background,
  },
  title: { margin: 0, fontSize: font.lg, fontWeight: 650, lineHeight: 1.3 },
  passed: { fontSize: font.sm, color: colors.muted },
  unit: { marginTop: space[4] },
  unitTitle: {
    margin: 0,
    marginBottom: space[1],
    paddingInline: space[2],
    fontSize: font.sm,
    fontWeight: 600,
    color: colors.accent,
  },
  list: { margin: 0, padding: 0, listStyle: 'none' },
  lesson: {
    display: 'flex',
    alignItems: 'center',
    gap: space[2],
    minHeight: 40,
    // Clear of the top of the sheet when tabbing backwards.
    scrollMarginTop: 80,
    paddingInline: space[2],
    borderRadius: radius.md,
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
    color: colors.foreground,
    textDecoration: 'none',
    outlineColor: colors.accent,
    outlineOffset: -2,
  },
  current: { backgroundColor: colors.surface, fontWeight: 600 },
  number: { flexShrink: 0, width: 28, fontWeight: 400, fontVariantNumeric: 'tabular-nums', color: colors.muted },
  name: { flexGrow: 1, minWidth: 0 },
})
