import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Circle, CircleCheck } from 'lucide-react'
import { type ReactNode, useMemo } from 'react'
import { buttonStyles } from '../components/button-styles'
import { Card } from '../components/Card'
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
import type { GuessKind } from '../test/guess'
import { rankKeys, weakKeys } from '../test/keys'
import { dueWords, REVIEW_SIZE } from '../test/schedule'
import { useToday } from '../test/useToday'
import { colors, font, media, space } from '../tokens.stylex'

export const Route = createFileRoute('/practice')({ component: PracticePage })

function PracticePage() {
  return (
    <>
      <PageTitle note="Work on what went wrong before, or play with words from the dictionary.">Practice</PageTitle>
      <div {...stylex.props(styles.cards)}>
        <PlanCard />
        <ChallengeCard />
        <WordCard />
        <ReviewCard />
        <KeysCard />
        <GuessCard kind="meaning" title="Guess the word">
          Read what a word means, and type the word. Ten each time.
        </GuessCard>
        <GuessCard kind="spelling" title="Fill in the spelling">
          Choose between letters that sound alike, such as ि and ी or ब and व, and type the word.
        </GuessCard>
        <FallingCard />
      </div>
    </>
  )
}

function PlanCard() {
  const { steps, next, started } = usePlan()
  return (
    <Card
      wide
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

function ChallengeCard() {
  const today = useToday()
  const results = useStore(resultsStore)
  const first = findChallenge(today, results)
  return (
    <Card
      title="Daily challenge"
      action={
        <Link
          to="/"
          search={{ mode: 'challenge' }}
          {...stylex.props(buttonStyles.base, first ? buttonStyles.quiet : buttonStyles.primary)}
        >
          {first ? 'Type it again' : 'Start'}
        </Link>
      }
    >
      <p {...stylex.props(styles.text)}>
        The same 30 words for everyone today. Your first try is the one that counts, and you can send it to friends.
      </p>
      {first && (
        <p {...stylex.props(styles.today)}>
          Today: {Math.round(first.wpm)} WPM, {shownAccuracy(first.accuracy)}%
        </p>
      )}
    </Card>
  )
}

function WordCard() {
  const today = useToday()
  const { meanings, failed } = useMeanings()
  // Goes through all of the everyday words, so not on every render.
  const found = useMemo(() => meanings && wordOfDay(today, meanings), [meanings, today])
  return (
    <Card
      title="Word of the day"
      action={
        found && (
          <Link
            to="/"
            search={{ mode: 'practice', amount: 'today' }}
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
          >
            Type it
          </Link>
        )
      }
    >
      {found ? (
        <div lang="ne">
          <p {...stylex.props(styles.today)}>{found.word}</p>
          <p {...stylex.props(styles.text)}>{meanings?.[found.word]?.[0]}</p>
        </div>
      ) : (
        <p {...stylex.props(styles.text)}>{failed ? "The dictionary couldn't be loaded." : 'Loading…'}</p>
      )}
    </Card>
  )
}

function FallingCard() {
  const { best } = useStore(fallingStore)
  return (
    <Card
      title="Falling words"
      action={
        <Link to="/falling" {...stylex.props(buttonStyles.base, buttonStyles.primary)}>
          Play
        </Link>
      }
    >
      <p {...stylex.props(styles.text)}>
        Type each word before it lands. Choose common words, a topic or your weak keys.
      </p>
      {best > 0 && <p {...stylex.props(styles.today)}>Your best: {best}</p>}
    </Card>
  )
}

function GuessCard({ kind, title, children }: { kind: GuessKind; title: string; children: ReactNode }) {
  return (
    <Card
      title={title}
      action={
        <Link to="/guess" search={{ kind }} {...stylex.props(buttonStyles.base, buttonStyles.primary)}>
          Play
        </Link>
      }
    >
      <p {...stylex.props(styles.text)}>{children}</p>
    </Card>
  )
}

function ReviewCard() {
  const reviews = useStore(reviewStore)
  const due = dueWords(reviews, useToday())
  const waiting = Object.keys(reviews).length - due.length
  return (
    <Card
      title="Review"
      action={
        due.length > 0 && (
          <Link
            to="/"
            search={{ mode: 'practice', amount: 'review' }}
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
          >
            Review {Math.min(due.length, REVIEW_SIZE)} {due.length === 1 ? 'word' : 'words'}
          </Link>
        )
      }
    >
      <p {...stylex.props(styles.text)}>
        Words you got wrong come back after 1, 3 and 7 days, until you type them right each time.
      </p>
      {due.length > 0 ? (
        <p lang="ne" {...stylex.props(styles.words)}>
          {due.slice(0, 8).join(' ')}
        </p>
      ) : (
        <p {...stylex.props(styles.text)}>
          {waiting === 0
            ? 'Nothing to review yet.'
            : `Nothing is due today. ${waiting} ${waiting === 1 ? 'word comes' : 'words come'} back later.`}
        </p>
      )}
    </Card>
  )
}

function KeysCard() {
  const stats = useStore(keyStatsStore)
  const weak = weakKeys(stats)
  const known = rankKeys(stats).length > 0
  return (
    <Card
      title="Weak keys"
      action={
        <>
          {known && (
            <Link
              to="/"
              search={{ mode: 'practice', amount: 'weak' }}
              {...stylex.props(buttonStyles.base, buttonStyles.primary)}
            >
              Practise weak keys
            </Link>
          )}
          <Link to="/keys" {...stylex.props(buttonStyles.base, buttonStyles.quiet)}>
            All keys
          </Link>
        </>
      }
    >
      <p {...stylex.props(styles.text)}>
        {known ? 'Words with the characters you miss or look for longest.' : 'Finish a test or two first.'}
      </p>
      {weak.length > 0 && (
        <p lang="ne" {...stylex.props(styles.words)}>
          {weak.map(keycap).join(' ')}
        </p>
      )}
    </Card>
  )
}

const styles = stylex.create({
  cards: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', [media.narrow]: 'minmax(0, 1fr)' },
    gap: space[4],
  },
  text: { margin: 0, color: colors.muted },
  words: { margin: 0, fontSize: font.lg, lineHeight: 1.7 },
  today: { margin: 0, fontSize: font.lg, lineHeight: 1.7, fontWeight: 600 },
  steps: { display: 'flex', flexWrap: 'wrap', gap: space[5], margin: 0, padding: 0, listStyle: 'none' },
  step: { display: 'inline-flex', alignItems: 'center', gap: space[2], color: colors.muted },
  current: { color: colors.foreground, fontWeight: 600 },
  done: { color: colors.accent },
})
