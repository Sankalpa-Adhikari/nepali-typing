import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { Trophy } from 'lucide-react'
import { LineChart } from '../components/LineChart'
import { focusOnMount } from '../components/focus-on-mount'
import { LessonOutcome } from '../components/LessonOutcome'
import { WordReview } from '../components/WordReview'
import { buttonStyles } from '../components/button-styles'
import { PageTitle, Stat } from '../components/ui'
import { describeResult, findResult, personalBests, resultsStore } from '../storage/results'
import { useStore } from '../storage/store'
import { textsStore } from '../storage/texts'
import { currentPart } from '../test/texts'
import { wasKept } from '../test/run'
import { shownAccuracy } from '../test/stats'
import { toSearch, usesWords } from '../test/config'
import { kindOf, notCountedNotes } from '../test/counting'
import { colors, font, media, radius, space } from '../tokens.stylex'

export const Route = createFileRoute('/results/$resultId')({
  loader: ({ params }) => {
    const results = resultsStore.get()
    const result = findResult(params.resultId)
    if (!result) throw notFound()
    return { result, best: personalBests(results).get(kindOf(result).id) }
  },
  component: ResultPage,
  notFoundComponent: () => (
    <>
      <PageTitle note="Results are kept in the browser they were typed in. This one may be from another browser, your history was cleared, or the test didn't count.">
        Result not found
      </PageTitle>
      <div>
        <Link to="/" {...stylex.props(buttonStyles.base, buttonStyles.primary)}>
          Take a test
        </Link>
      </div>
    </>
  ),
})

function ResultPage() {
  const { result, best } = Route.useLoaderData()
  const { characters, samples } = result
  const texts = useStore(textsStore)
  const custom = texts.find((t) => t.id === result.config.amount)
  const textGone = result.config.mode === 'custom' && !custom
  const part = custom && currentPart(custom)
  const next =
    result.config.mode === 'practice'
      ? 'Practise again'
      : !part
        ? 'Next test'
        : part.count === 1
          ? 'Type it again'
          : part.number > 1
            ? `Continue with part ${part.number}`
            : 'Start from part 1'
  // A short custom text is the same every time anyway. Older results no longer have their words.
  const canRepeat =
    Boolean(result.words?.length) &&
    (usesWords(result.config.mode) || result.config.mode === 'quote' || (result.text?.count ?? 1) > 1)
  const seconds = samples.map((_, i) => Math.round(Math.min((i + 1) * result.sampleSeconds, result.seconds) * 10) / 10)

  return (
    <div {...stylex.props(styles.page)}>
      <div {...stylex.props(styles.heading)}>
        <h1 {...stylex.props(styles.title)}>
          Result: {describeResult(result)}
          {result.text && result.text.count > 1 && `, part ${result.text.number} of ${result.text.count}`}
        </h1>
        {result.best && (
          <span {...stylex.props(styles.badge)}>
            <Trophy size={15} aria-hidden /> New personal best
          </span>
        )}
      </div>
      {result.config.mode === 'lesson' && <LessonOutcome lessonId={result.config.amount} accuracy={result.accuracy} />}
      {!wasKept(result.id) && (
        <p role="alert" {...stylex.props(styles.notCounted)}>
          The browser's storage is full or blocked, so this will be lost when you close the page.
          {texts.length > 0 && ' Deleting a custom text can make room.'}
        </p>
      )}
      {result.notCounted && (
        <p {...stylex.props(styles.notCounted, !notCountedNotes[result.notCounted].warning && styles.practice)}>
          {notCountedNotes[result.notCounted].text}
        </p>
      )}
      <div {...stylex.props(styles.overview)}>
        <dl {...stylex.props(styles.main)}>
          <Stat hero label="WPM" value={String(Math.round(result.wpm))} />
          <Stat hero label="Accuracy" value={`${shownAccuracy(result.accuracy)}%`} />
        </dl>
        <LineChart
          label="Typing speed through the test"
          ticks={seconds.map(String)}
          titles={seconds.map((s) => `${s} s`)}
          series={[
            { name: 'WPM so far', values: samples.map((s) => s.wpm) },
            {
              name:
                result.sampleSeconds > 1 ? `Raw speed every ${result.sampleSeconds} seconds` : 'Raw speed each second',
              values: samples.map((s) => s.raw),
              quiet: true,
            },
          ]}
          marks={{ name: 'mistakes', values: samples.map((s) => s.errors) }}
        />
      </div>
      <dl {...stylex.props(styles.stats)}>
        <Stat label="Raw WPM" value={String(Math.round(result.raw))} />
        <Stat label="Consistency" value={`${Math.round(result.consistency)}%`} />
        <Stat label="Time" value={`${Math.round(result.seconds)} s`} />
        {best && best.id !== result.id && <Stat label="Your best" value={`${Math.round(best.wpm)} WPM`} />}
        <Stat
          label="Characters"
          value={String(characters.correct)}
          note={`correct, ${characters.incorrect} wrong, ${characters.extra} extra, ${characters.missed} missed`}
        />
      </dl>
      {result.config.mode !== 'lesson' && (
        <div {...stylex.props(styles.actions)}>
          <Link
            to="/"
            // Without its text, the usual test rather than some other text.
            search={textGone ? {} : toSearch(result.config)}
            ref={focusOnMount}
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
          >
            {next}
          </Link>
          {result.config.mode === 'practice' && (
            <Link to="/" {...stylex.props(buttonStyles.base, buttonStyles.quiet)}>
              Back to tests
            </Link>
          )}
          {canRepeat && (
            <Link
              to="/"
              search={{ ...toSearch(result.config), repeat: result.id }}
              {...stylex.props(buttonStyles.base, buttonStyles.quiet)}
            >
              Repeat this test
            </Link>
          )}
          <Link to="/history" {...stylex.props(buttonStyles.base, buttonStyles.quiet)}>
            History
          </Link>
        </div>
      )}
      <WordReview words={result.words} />
    </div>
  )
}

const styles = stylex.create({
  page: { display: 'grid', gap: space[6], gridTemplateColumns: 'minmax(0, 1fr)' },
  heading: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space[3] },
  title: { margin: 0, fontSize: font.lg, fontWeight: 600 },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space[2],
    paddingInline: space[3],
    paddingBlock: space[1],
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    color: colors.accentForeground,
    fontSize: font.sm,
    fontWeight: 600,
  },
  // The two figures that matter beside the chart, the rest in a row below.
  overview: {
    display: 'grid',
    gridTemplateColumns: { default: 'auto minmax(0, 1fr)', [media.narrow]: 'minmax(0, 1fr)' },
    columnGap: space[12],
    rowGap: space[6],
  },
  main: {
    display: 'flex',
    flexDirection: { default: 'column', [media.narrow]: 'row' },
    columnGap: space[12],
    rowGap: space[5],
    margin: 0,
  },
  stats: { display: 'flex', flexWrap: 'wrap', columnGap: space[12], rowGap: space[4], margin: 0 },
  notCounted: { margin: 0, color: colors.error },
  practice: { color: colors.muted },
  actions: { display: 'flex', flexWrap: 'wrap', gap: space[3] },
})
