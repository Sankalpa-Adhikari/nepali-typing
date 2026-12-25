import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  BookOpen,
  CalendarDays,
  Circle,
  CircleCheck,
  CloudRain,
  History,
  Keyboard,
  Lightbulb,
  type LucideIcon,
  SpellCheck,
} from 'lucide-react'
import { type ReactNode, useMemo } from 'react'
import { buttonStyles } from '../components/button-styles'
import { Card } from '../components/Card'
import { Group } from '../components/Group'
import { PageTitle } from '../components/ui'
import { keycap } from '../nepali/layout'
import { useMeanings } from '../nepali/meanings'
import { fallingStore } from '../storage/falling'
import { findChallenge, resultsStore } from '../storage/results'
import { wordOfDay } from '../test/daily'
import { shownAccuracy } from '../test/stats'
import { keyStatsStore, reviewStore } from '../storage/practice'
import { startPlan, usePlan } from '../storage/plan'
import { useStore } from '../storage/store'
import { rankKeys, weakKeys } from '../test/keys'
import { dueWords, REVIEW_SIZE } from '../test/schedule'
import { useToday } from '../test/useToday'
import { colors, font, media, space } from '../tokens.stylex'

export const Route = createFileRoute('/practice')({ component: PracticePage })

function PracticePage() {
  return (
    <>
      <PageTitle note="Start with today's plan, or pick something below.">Practice</PageTitle>
      <PlanCard />
      <Group title="Today">
        <ChallengeRow />
        <WordRow />
      </Group>
      <Group
        title="Your mistakes"
        action={
          <Link to="/keys" {...stylex.props(styles.more)}>
            All keys
          </Link>
        }
      >
        <ReviewRow />
        <KeysRow />
      </Group>
      <Group title="Games">
        <Activity icon={Lightbulb} title="Guess the word" action={<GuessLink kind="meaning" />}>
          Read what a word means, and type the word.
        </Activity>
        <Activity icon={SpellCheck} title="Fill in the spelling" action={<GuessLink kind="spelling" />}>
          Choose between letters that sound alike, such as ि and ी.
        </Activity>
        <FallingRow />
      </Group>
    </>
  )
}

type ActivityProps = {
  icon: LucideIcon
  title: string
  /** Missing while there is nothing to do. */
  action?: ReactNode
  children: ReactNode
}

/** One thing to practise: a line about it, and the way to start it. Only the plan has a colored button. */
function Activity({ icon: Icon, title, action, children }: ActivityProps) {
  return (
    <section aria-label={title} {...stylex.props(styles.activity)}>
      <Icon size={20} aria-hidden {...stylex.props(styles.icon)} />
      <div {...stylex.props(styles.about)}>
        <h3 {...stylex.props(styles.title)}>{title}</h3>
        <p {...stylex.props(styles.text)}>{children}</p>
      </div>
      {action}
    </section>
  )
}

const quietLink = stylex.props(buttonStyles.base, buttonStyles.quiet)

function PlanCard() {
  const { steps, next, started } = usePlan()
  return (
    <Card
      title="Today's plan"
      action={
        next && (
          <Link
            to="/"
            search={next.search}
            onClick={startPlan}
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
          >
            {started && steps.some((step) => step.done) ? 'Continue' : 'Start'}
          </Link>
        )
      }
    >
      <p {...stylex.props(styles.text)}>
        {next ? 'A short session, one step after the other.' : 'All done for today. Anything else is extra.'}
      </p>
      <ol {...stylex.props(styles.steps)}>
        {steps.map((step) => (
          <li key={step.id} {...stylex.props(styles.step, step === next && styles.current)}>
            {step.done ? (
              <CircleCheck size={18} aria-label="Done:" {...stylex.props(styles.done)} />
            ) : (
              <Circle size={18} aria-hidden />
            )}
            {step.title}
          </li>
        ))}
      </ol>
    </Card>
  )
}

function ChallengeRow() {
  const today = useToday()
  const results = useStore(resultsStore)
  const first = findChallenge(today, results)
  return (
    <Activity
      icon={CalendarDays}
      title="Daily challenge"
      action={
        <Link to="/" search={{ mode: 'challenge' }} {...quietLink}>
          {first ? 'Type it again' : 'Start'}
        </Link>
      }
    >
      {first
        ? `Today: ${Math.round(first.wpm)} WPM, ${shownAccuracy(first.accuracy)}%`
        : 'The same 30 words for everyone. Your first try counts.'}
    </Activity>
  )
}

function WordRow() {
  const today = useToday()
  const { meanings, failed } = useMeanings()
  // Goes through all of the everyday words, so not on every render.
  const found = useMemo(() => meanings && wordOfDay(today, meanings), [meanings, today])
  return (
    <Activity
      icon={BookOpen}
      title="Word of the day"
      action={
        found && (
          <Link to="/" search={{ mode: 'practice', amount: 'today' }} {...quietLink}>
            Type it
          </Link>
        )
      }
    >
      {found ? (
        <span lang="ne">
          <strong {...stylex.props(styles.strong)}>{found.word}</strong> – {meanings?.[found.word]?.[0]}
        </span>
      ) : failed ? (
        "The dictionary couldn't be loaded."
      ) : (
        'Loading…'
      )}
    </Activity>
  )
}

function ReviewRow() {
  const reviews = useStore(reviewStore)
  const due = dueWords(reviews, useToday())
  const waiting = Object.keys(reviews).length - due.length
  return (
    <Activity
      icon={History}
      title="Review"
      action={
        due.length > 0 && (
          <Link to="/" search={{ mode: 'practice', amount: 'review' }} {...quietLink}>
            Review {Math.min(due.length, REVIEW_SIZE)} {due.length === 1 ? 'word' : 'words'}
          </Link>
        )
      }
    >
      {due.length > 0 ? (
        <span lang="ne" {...stylex.props(styles.strong)}>
          {due.slice(0, 8).join(' ')}
        </span>
      ) : waiting === 0 ? (
        'Words you get wrong come back here after 1, 3 and 7 days.'
      ) : (
        `Nothing is due today. ${waiting} ${waiting === 1 ? 'word comes' : 'words come'} back later.`
      )}
    </Activity>
  )
}

function KeysRow() {
  const stats = useStore(keyStatsStore)
  const weak = weakKeys(stats)
  const known = rankKeys(stats).length > 0
  return (
    <Activity
      icon={Keyboard}
      title="Weak keys"
      action={
        known && (
          <Link to="/" search={{ mode: 'practice', amount: 'weak' }} {...quietLink}>
            Practise
          </Link>
        )
      }
    >
      {known ? 'The characters you miss or look for longest' : 'Finish a test or two to find out which they are.'}
      {weak.length > 0 && (
        <>
          {': '}
          <span lang="ne" {...stylex.props(styles.strong)}>
            {weak.map(keycap).join(' ')}
          </span>
        </>
      )}
    </Activity>
  )
}

const GuessLink = ({ kind }: { kind: 'meaning' | 'spelling' }) => (
  <Link to="/guess" search={{ kind }} {...quietLink}>
    Play
  </Link>
)

function FallingRow() {
  const { best } = useStore(fallingStore)
  return (
    <Activity
      icon={CloudRain}
      title="Falling words"
      action={
        <Link to="/falling" {...quietLink}>
          Play
        </Link>
      }
    >
      Type each word before it lands. {best > 0 && <span {...stylex.props(styles.strong)}>Your best: {best}</span>}
    </Activity>
  )
}

const styles = stylex.create({
  more: { paddingBlock: space[1], fontSize: font.sm, color: colors.accent, textUnderlineOffset: 3 },
  activity: {
    display: 'flex',
    alignItems: 'center',
    gap: { default: space[4], [media.narrow]: space[3] },
    minHeight: 68,
    paddingBlock: space[2],
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: colors.border,
  },
  icon: { flexShrink: 0, color: colors.muted },
  about: { flexGrow: 1, minWidth: 0 },
  title: { margin: 0, fontSize: font.base, fontWeight: 600 },
  text: { margin: 0, fontSize: font.sm, color: colors.muted },
  strong: { fontWeight: 600, color: colors.foreground },
  steps: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: space[5],
    rowGap: space[2],
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  step: { display: 'inline-flex', alignItems: 'center', gap: space[2], color: colors.muted },
  current: { color: colors.foreground, fontWeight: 600 },
  done: { color: colors.accent },
})
