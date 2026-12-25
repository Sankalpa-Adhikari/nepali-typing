import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Navigate, useNavigate } from '@tanstack/react-router'
import { Keyboard as KeyboardIcon, RotateCcw } from 'lucide-react'
import { Suspense, use, useRef, useState } from 'react'
import { ConfigBar } from '../components/ConfigBar'
import { DocumentArea } from '../components/DocumentArea'
import { Keyboard } from '../components/Keyboard'
import { LessonHeader } from '../components/LessonHeader'
import { TypingArea } from '../components/TypingArea'
import { findMeaning, useMeanings } from '../nepali/meanings'
import { keyStatsStore } from '../storage/practice'
import { settingsStore } from '../storage/settings'
import { useStore } from '../storage/store'
import { updateText } from '../storage/texts'
import { findLesson, parseConfig, type TestConfig, type TestSearch, toSearch } from '../test/config'
import { nextChar } from '../test/engine'
import { useFocusMode, useSetFocusMode } from '../test/focus-mode'
import { weakKeys } from '../test/keys'
import { chooseUsualTest, openRun, prepareRun, type Run } from '../test/run'
import { useTypingTest } from '../test/useTypingTest'
import { colors, font, media, radius, space } from '../tokens.stylex'

export const Route = createFileRoute('/')({
  validateSearch: (search): TestSearch => {
    const config = parseConfig(search)
    if (!config) return {}
    return { ...toSearch(config), ...(typeof search.repeat === 'string' && { repeat: search.repeat }) }
  },
  component: TestPage,
})

function TestPage() {
  const search = Route.useSearch()
  return (
    // Some tests are made from the dictionary, which has to be fetched first.
    <Suspense>
      {/* A new key is a new run: whenever something else is asked for in this tab. */}
      <OpenRun key={JSON.stringify(search)} search={search} />
    </Suspense>
  )
}

function OpenRun({ search }: { search: TestSearch }) {
  const [waiting] = useState(() => prepareRun(search))
  if (waiting) use(waiting)
  const [run] = useState(() => openRun(search))
  return run ? <Test run={run} /> : <Navigate to="/custom" replace />
}

function Test({ run }: { run: Run }) {
  const { config, pace } = run
  const navigate = useNavigate()
  const settings = useStore(settingsStore)
  // A lesson is about finding the keys, so it always shows them.
  const showKeyboard = settings.keyboard || config.mode === 'lesson'
  const weak = weakKeys(useStore(keyStatsStore))
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { state, press, backspace, restart } = useTypingTest(run, (done) => {
    const result = run.finish(done)
    void navigate({ to: '/results/$resultId', params: { resultId: result.id } })
  })
  const running = state.status === 'running'
  useSetFocusMode(running)
  const focusMode = useFocusMode()

  function changeConfig(next: TestConfig) {
    // Custom without a text only opens /custom, which makes the choice once there is one.
    chooseUsualTest(next)
    // So that it's the one to come back to.
    if (next.mode === 'custom' && next.amount) updateText(next.amount, { usedAt: Date.now() })
    void navigate({ to: '/', search: toSearch(next), replace: true })
  }

  const progress =
    config.mode === 'time'
      ? `${config.amount - state.samples.length}`
      : config.mode === 'document'
        ? clock(config.amount - state.samples.length)
        : `${state.typed.length - 1}/${state.words.length}`
  const learning = config.mode === 'lesson' || config.mode === 'practice'
  const { meanings } = useMeanings(settings.meanings && learning)
  const word = state.words[state.typed.length - 1]
  const meaning = settings.meanings && learning && meanings && word ? findMeaning(meanings, word)?.senses[0] : undefined
  const wpm = state.samples.at(-1)?.wpm

  // Rules that are easy to forget about, and then look like a bug.
  const notes = [
    config.mode === 'document' && 'The time starts with your first key',
    run.repeated && 'Same words as before',
    run.rule === 'stop' && 'Stops until right',
    run.rule === 'final' && 'No Backspace',
    settings.oppositeShift && 'Opposite Shift only',
    pace !== undefined && `Pace ${Math.round(pace)} WPM`,
    run.noPaceYet && 'No pace yet for this test',
  ].filter(Boolean)

  const typing = {
    state,
    settings: { ...settings, keyboard: showKeyboard },
    inputRef,
    onPress: press,
    onBackspace: backspace,
    onRestart: restart,
  }

  return (
    <div {...stylex.props(styles.test, (config.mode === 'lesson' || config.mode === 'document') && styles.lesson)}>
      <div {...stylex.props(styles.fades, focusMode && styles.faded)}>
        {config.mode === 'lesson' ? (
          <LessonHeader lesson={findLesson(config.amount)} />
        ) : (
          <ConfigBar config={config} text={run.text} onChange={changeConfig} />
        )}
      </div>
      <div>
        {/* The live figures take the place of the notes, so nothing moves when the test starts. */}
        <div {...stylex.props(styles.above)}>
          <div {...stylex.props(styles.layer, styles.live, styles.fades, !running && styles.faded)}>
            <span>{progress}</span>
            {settings.liveWpm && wpm !== undefined && <span {...stylex.props(styles.wpm)}>{Math.round(wpm)} WPM</span>}
          </div>
          <p {...stylex.props(styles.layer, styles.notes, styles.fades, running && styles.faded)}>
            {notes.join(' · ')}
          </p>
          {/* Beside the live figures, on one line, so the words and the keyboard stay where they are. */}
          {meaning && (running || notes.length === 0) && (
            <p lang="ne" title={meaning} {...stylex.props(styles.layer, styles.meaning)}>
              {meaning}
            </p>
          )}
        </div>
        {config.mode === 'document' ? (
          <DocumentArea paragraphs={run.paragraphs} {...typing} />
        ) : (
          <TypingArea pace={pace} {...typing} />
        )}
      </div>
      {/* Right after the typing area in the tab order, so Tab then Enter restarts. */}
      <div {...stylex.props(styles.actions)}>
        <button
          type="button"
          aria-keyshortcuts="Escape"
          onClick={() => {
            restart()
            inputRef.current?.focus()
          }}
          {...stylex.props(styles.action)}
        >
          <RotateCcw size={16} aria-hidden /> Restart
          <kbd aria-hidden {...stylex.props(styles.kbd)}>
            Esc
          </kbd>
        </button>
        {config.mode !== 'lesson' && (
          <button
            type="button"
            onClick={() => {
              settingsStore.set({ ...settings, keyboard: !settings.keyboard })
              inputRef.current?.focus()
            }}
            {...stylex.props(styles.action)}
          >
            <KeyboardIcon size={16} aria-hidden /> {settings.keyboard ? 'Hide keyboard' : 'Show keyboard'}
          </button>
        )}
      </div>
      {showKeyboard && <Keyboard next={nextChar(state)} weak={weak} onPress={press} onBackspace={backspace} />}
    </div>
  )
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const styles = stylex.create({
  test: { display: 'grid', gap: space[6], marginBlock: 'auto', gridTemplateColumns: 'minmax(0, 1fr)' },
  // A lesson's heading and a document's pages are taller than usual, and the keyboard should still fit.
  lesson: { gap: space[3] },
  fades: { transitionProperty: 'opacity', transitionDuration: '200ms' },
  faded: { opacity: { default: 0, ':focus-within': 1 } },
  above: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'center', minHeight: 42 },
  layer: { gridArea: '1 / 1' },
  notes: { margin: 0, textAlign: 'center', fontSize: font.sm, color: colors.muted },
  meaning: {
    minWidth: 0,
    margin: 0,
    paddingLeft: { default: 220, [media.narrow]: 130 },
    paddingRight: { default: 220, [media.narrow]: 0 },
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textAlign: 'center',
    fontSize: font.base,
    lineHeight: 1.7,
    color: colors.muted,
  },
  live: {
    display: 'flex',
    alignItems: 'baseline',
    gap: space[4],
    fontSize: font.xl,
    fontWeight: 600,
    color: colors.accent,
    fontVariantNumeric: 'tabular-nums',
  },
  wpm: { fontSize: font.base, color: colors.muted, fontWeight: 400 },
  actions: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: space[2] },
  action: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space[2],
    minHeight: 38,
    paddingInline: space[4],
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
    color: { default: colors.muted, ':hover': colors.foreground, ':focus-visible': colors.foreground },
    fontSize: font.sm,
    cursor: 'pointer',
    outlineColor: colors.accent,
  },
  kbd: {
    // A touch screen has no Esc key.
    display: { default: 'inline', '@media (hover: none)': 'none', [media.narrow]: 'none' },
    paddingInline: 6,
    borderRadius: radius.sm,
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
    fontFamily: 'inherit',
    fontSize: font.xs,
  },
})
