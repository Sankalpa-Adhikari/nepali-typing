import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Navigate, useNavigate } from '@tanstack/react-router'
import { Keyboard as KeyboardIcon, Repeat, RotateCcw } from 'lucide-react'
import { Suspense, use, useRef, useState } from 'react'
import { ConfigBar } from '../components/ConfigBar'
import { DocumentArea } from '../components/DocumentArea'
import { Keyboard } from '../components/Keyboard'
import { LessonHeader } from '../components/LessonHeader'
import { ThemeMenu } from '../components/ThemeMenu'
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
  // Hiding it for tests shouldn't hide it where the keys are learned.
  const keyboardSetting = config.mode === 'lesson' ? 'lessonKeyboard' : 'keyboard'
  const showKeyboard = settings[keyboardSetting]
  const weak = weakKeys(useStore(keyStatsStore))
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { state, press, backspace, restart, repeat } = useTypingTest(run, (done) => {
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
    run.rule === 'stop' && 'Stops until right',
    run.rule === 'final' && 'No Backspace',
    settings.oppositeShift && 'Opposite Shift only',
    pace !== undefined && `Pace ${Math.round(pace)} WPM`,
    run.noPaceYet && 'No pace yet for this test',
  ].filter(Boolean)

  // A lesson's heading and a document's pages are taller than usual, and the keyboard should still fit.
  const dense = config.mode === 'lesson' || config.mode === 'document'

  const typing = {
    state,
    settings: { ...settings, keyboard: showKeyboard },
    inputRef,
    onPress: press,
    onBackspace: backspace,
    onRestart: restart,
  }

  return (
    <div {...stylex.props(styles.page, dense && styles.dense)}>
      <div {...stylex.props(styles.fades, styles.top, focusMode && styles.faded)}>
        {config.mode === 'lesson' ? (
          <LessonHeader lesson={findLesson(config.amount)} onSheetClosed={() => inputRef.current?.focus()} />
        ) : (
          <ConfigBar config={config} text={run.text} onChange={changeConfig} />
        )}
      </div>
      <div {...stylex.props(styles.test, dense ? styles.dense : !showKeyboard && styles.alone)}>
        <div>
          {/* The live figures take the place of the notes, so nothing moves when the test starts. */}
          <div {...stylex.props(styles.above)}>
            <div {...stylex.props(styles.layer, styles.live, styles.fades, !running && styles.faded)}>
              <span>{progress}</span>
              {settings.liveWpm && wpm !== undefined && (
                <span {...stylex.props(styles.wpm)}>{Math.round(wpm)} WPM</span>
              )}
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
          <button
            type="button"
            title="Start over with the same words"
            disabled={state.status === 'idle'}
            onClick={() => {
              repeat()
              inputRef.current?.focus()
            }}
            {...stylex.props(styles.action)}
          >
            <Repeat size={16} aria-hidden /> Repeat
          </button>
          <button
            type="button"
            onClick={() => {
              settingsStore.set({ ...settings, [keyboardSetting]: !showKeyboard })
              inputRef.current?.focus()
            }}
            {...stylex.props(styles.action)}
          >
            <KeyboardIcon size={16} aria-hidden /> {showKeyboard ? 'Hide keyboard' : 'Show keyboard'}
          </button>
        </div>
        {showKeyboard && <Keyboard next={nextChar(state)} weak={weak} onPress={press} onBackspace={backspace} />}
      </div>
      <footer {...stylex.props(styles.footer, dense && styles.denseFooter, styles.fades, focusMode && styles.faded)}>
        <ThemeMenu onChosen={() => inputRef.current?.focus()} />
      </footer>
    </div>
  )
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const styles = stylex.create({
  page: { display: 'flex', flexDirection: 'column', flexGrow: 1, gap: space[6] },
  /** The config bar or a lesson's heading stays near the header, a little lower in a tall window, with the test in the middle of what is left. */
  top: { marginTop: 'clamp(-6px, 8vh - 62px, 48px)' },
  test: { display: 'grid', gap: space[6], marginBlock: 'auto', gridTemplateColumns: 'minmax(0, 1fr)' },
  dense: { gap: space[3] },
  /** Without the keyboard, makes up for the header and the config bar, so the words are in the middle of the window. */
  alone: { paddingBottom: 'clamp(0px, 100vh - 500px, 8vh + 48px)' },
  /** Mostly in the space that the page leaves at its end, so that the keyboard still fits above it. */
  footer: { display: 'flex', justifyContent: 'flex-end', marginTop: -20, marginBottom: -24 },
  denseFooter: { marginTop: -8 },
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
    // Three of them fit in a row on a phone.
    paddingInline: { default: space[4], [media.narrow]: 6 },
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: { default: 'transparent', ':hover': colors.surface },
    color: { default: colors.muted, ':hover': colors.foreground, ':focus-visible': colors.foreground },
    fontSize: font.sm,
    cursor: { default: 'pointer', ':disabled': 'default' },
    opacity: { default: 1, ':disabled': 0.5 },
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
