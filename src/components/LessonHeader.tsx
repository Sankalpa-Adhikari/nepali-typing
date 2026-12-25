import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, List, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { isJoiner, keycap, strokeName } from '../nepali/layout'
import { type Lesson, lessons } from '../nepali/lessons'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'
import { LessonSheet } from './LessonSheet'

type Props = {
  lesson: Lesson
  /** The list of lessons was closed: can take the focus back to the typing. */
  onSheetClosed: () => void
}

/** Shown above a lesson in place of the test options: what's new, and where the keys are. */
export function LessonHeader({ lesson, onSheetClosed }: Props) {
  const [choosing, setChoosing] = useState(false)
  const index = lessons.indexOf(lesson)
  const chars = [...new Set(lesson.alphabet?.join('') ?? lesson.chars)].filter((char) => !isJoiner(char))
  return (
    <div {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.line)}>
        <h1 {...stylex.props(styles.title)}>
          {index + 1}. {lesson.title}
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
        <div {...stylex.props(styles.buttons)}>
          <StepLink label="Previous lesson" icon={ChevronLeft} lesson={lessons[index - 1]} />
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label="All lessons"
            title="All lessons"
            onClick={() => setChoosing(true)}
            {...stylex.props(buttonStyles.base, buttonStyles.icon, styles.button)}
          >
            <List size={18} aria-hidden />
          </button>
          <StepLink label="Next lesson" icon={ChevronRight} lesson={lessons[index + 1]} />
        </div>
      </div>
      {choosing && (
        <LessonSheet
          current={lesson}
          onClose={() => {
            setChoosing(false)
            onSheetClosed()
          }}
        />
      )}
    </div>
  )
}

/** To the lesson before or after. Off rather than gone at either end, so the buttons stay in place. */
function StepLink({ label, icon: Icon, lesson }: { label: string; icon: LucideIcon; lesson: Lesson | undefined }) {
  const look = [buttonStyles.base, buttonStyles.icon, styles.button]
  if (!lesson)
    return (
      <button type="button" disabled aria-label={label} {...stylex.props(look, styles.off)}>
        <Icon size={18} aria-hidden />
      </button>
    )
  return (
    <Link
      to="/"
      search={{ mode: 'lesson', amount: lesson.id }}
      replace
      aria-label={label}
      title={`${label}: ${lesson.title}`}
      {...stylex.props(look)}
    >
      <Icon size={18} aria-hidden />
    </Link>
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
  // Doesn't make the line taller than its text, so that the keyboard still fits below.
  buttons: { display: 'flex', flexShrink: 0, gap: space[1], marginBlock: -4 },
  button: { width: 34, minHeight: 34 },
  off: { opacity: 0.4, pointerEvents: 'none' },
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
