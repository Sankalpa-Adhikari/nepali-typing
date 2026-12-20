import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Navigate, useNavigate } from '@tanstack/react-router'
import { RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { ConfigBar } from '../components/ConfigBar'
import { Keyboard } from '../components/Keyboard'
import { LessonHeader } from '../components/LessonHeader'
import { TypingArea } from '../components/TypingArea'
import { earlierSpeeds, findResult, saveResult } from '../storage/results'
import { keyStatsStore, practiceWordsStore } from '../storage/practice'
import { configStore, settingsStore } from '../storage/settings'
import { findText, textsStore, updateText } from '../storage/texts'
import { useStore } from '../storage/store'
import { defaultConfig, findLesson, parseConfig, type TestConfig, type TestSearch, toSearch } from '../test/config'
import { nextChar } from '../test/engine'
import { useFocusMode, useSetFocusMode } from '../test/focus-mode'
import { weakKeys } from '../test/keys'
import { paceSpeed } from '../test/pace'
import { currentPart, pickText } from '../test/texts'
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
  const saved = useStore(configStore)
  const texts = useStore(textsStore)
  const search = Route.useSearch()
  // Custom can't be reopened without a text: that would lead straight back to /custom.
  const last = saved.mode === 'custom' && texts.length === 0 ? defaultConfig : saved
  const asked = parseConfig(search) ?? last
  // The text may have been deleted, or none was named.
  const config = asked.mode === 'custom' ? { ...asked, amount: pickText(texts, asked.amount)?.id ?? null } : asked

  if (config.mode === 'custom' && !config.amount) return <Navigate to="/custom" replace />
  if (config.mode === 'practice' && config.amount === 'missed' && practiceWordsStore.get().length === 0)
    return <Navigate to="/" search={toSearch(last)} replace />
  // A new key is a new test: whenever the kind of test changes.
  return <Test key={JSON.stringify([config, search.repeat])} repeat={search.repeat} config={config} />
}

const usesHistory = ({ mode }: TestConfig) => mode !== 'lesson' && mode !== 'practice'

function Test({ config, repeat }: { config: TestConfig; repeat?: string }) {
  const navigate = useNavigate()
  const settings = useStore(settingsStore)
  // A lesson is about finding the keys, so it always shows them.
  const showKeyboard = settings.keyboard || config.mode === 'lesson'
  const weak = weakKeys(useStore(keyStatsStore))
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // Undefined if the result is gone; then it's an ordinary test. Kept, as finishing replaces the last uncounted result.
  const [[repeatWords, repeatedText]] = useState(() => {
    const result = repeat ? findResult(repeat) : undefined
    return [result?.words?.map((w) => w.word), result?.text] as const
  })
  // Kept too, as finishing moves on to the next part before the result page opens.
  const [custom] = useState(() => {
    const text = config.mode === 'custom' ? findText(config.amount) : undefined
    return text && { id: text.id, name: text.name, part: currentPart(text) }
  })
  const { state, press, backspace, restart } = useTypingTest(config, {
    customWords: custom?.part.words ?? [],
    rule: settings.mistakes,
    repeat: repeatWords,
    onDone: (done) => {
      const repeated = repeatWords !== undefined
      // Copied from the result, as the text may have moved on since then.
      const text = repeated
        ? repeatedText
        : custom && { name: custom.name, number: custom.part.number, count: custom.part.count }
      const result = saveResult(config, done, { repeated, text })
      if (custom && !repeated) updateText(custom.id, { position: custom.part.next, usedAt: Date.now() })
      void navigate({ to: '/results/$resultId', params: { resultId: result.id } })
    },
  })
  // Lessons are about accuracy, and practice is made of your hardest words, so your usual speed doesn't apply.
  const [pace] = useState(() => {
    if (config.mode === 'lesson' || (!usesHistory(config) && settings.pace !== 'custom')) return undefined
    return paceSpeed(settings.pace, settings.paceWpm, earlierSpeeds(config))
  })
  const running = state.status === 'running'
  useSetFocusMode(running)
  const focusMode = useFocusMode()

  function changeConfig(next: TestConfig) {
    // Without a text this only opens /custom, which saves the choice once there is one.
    if (next.mode !== 'custom' || textsStore.get().length > 0) configStore.set(next)
    void navigate({ to: '/', search: toSearch(next), replace: true })
  }

  const progress =
    config.mode === 'time'
      ? `${config.amount - state.samples.length}`
      : `${state.typed.length - 1}/${state.words.length}`
  const wpm = state.samples.at(-1)?.wpm

  // Rules that are easy to forget about, and then look like a bug.
  const notes = [
    repeatWords && 'Same words as before',
    settings.mistakes === 'stop' && 'Stops until right',
    settings.mistakes === 'final' && 'No Backspace',
    settings.oppositeShift && 'Opposite Shift only',
    pace !== undefined && `Pace ${Math.round(pace)} WPM`,
    pace === undefined &&
      (settings.pace === 'best' || settings.pace === 'average') &&
      usesHistory(config) &&
      'No pace yet for this test',
  ].filter(Boolean)

  return (
    <div {...stylex.props(styles.test, config.mode === 'lesson' && styles.lesson)}>
      <div {...stylex.props(styles.fades, focusMode && styles.faded)}>
        {config.mode === 'lesson' ? (
          <LessonHeader lesson={findLesson(config.amount)} />
        ) : (
          <ConfigBar
            config={config}
            text={repeatWords ? repeatedText : custom && { name: custom.name, ...custom.part }}
            onChange={changeConfig}
          />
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
        </div>
        <TypingArea
          state={state}
          settings={{ ...settings, keyboard: showKeyboard }}
          pace={pace}
          inputRef={inputRef}
          onPress={press}
          onBackspace={backspace}
          onRestart={restart}
        />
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
          {...stylex.props(styles.restart)}
        >
          <RotateCcw size={16} aria-hidden /> Restart
          <kbd aria-hidden {...stylex.props(styles.kbd)}>
            Esc
          </kbd>
        </button>
      </div>
      {showKeyboard && <Keyboard next={nextChar(state)} weak={weak} onPress={press} onBackspace={backspace} />}
    </div>
  )
}

const styles = stylex.create({
  test: { display: 'grid', gap: space[6], marginBlock: 'auto', gridTemplateColumns: 'minmax(0, 1fr)' },
  // A lesson's heading is taller than the options, and the keyboard should still fit.
  lesson: { gap: space[3] },
  fades: { transitionProperty: 'opacity', transitionDuration: '200ms' },
  faded: { opacity: { default: 0, ':focus-within': 1 } },
  above: { display: 'grid', alignItems: 'center', minHeight: 42 },
  layer: { gridArea: '1 / 1' },
  notes: { margin: 0, textAlign: 'center', fontSize: font.sm, color: colors.muted },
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
  actions: { display: 'flex', justifyContent: 'center' },
  restart: {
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
