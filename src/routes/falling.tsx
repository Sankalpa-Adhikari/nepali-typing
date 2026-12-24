import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { useEffect, useEffectEvent, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { buttonStyles } from '../components/button-styles'
import { Keyboard } from '../components/Keyboard'
import { KeyInput } from '../components/KeyInput'
import { MeaningDialog } from '../components/MeaningDialog'
import { RewardPanel } from '../components/RewardPanel'
import { Button, PageTitle, Stat } from '../components/ui'
import { Word } from '../components/Word'
import { topics } from '../nepali/topics'
import { wordsByLevel } from '../nepali/words'
import { type FallingPool, fallingStore } from '../storage/falling'
import { keyStatsStore } from '../storage/practice'
import { findReward, saveGame } from '../storage/results'
import { settingsStore } from '../storage/settings'
import { useStore } from '../storage/store'
import { longPauses } from '../test/counting'
import {
  createFalling,
  fallingAccuracy,
  type FallingState,
  fallingWords,
  LANES,
  LIVES,
  nextFallingChar,
  reduceFalling,
  wantsWord,
} from '../test/falling'
import { weakKeyWords } from '../test/practice'
import { createQueue } from '../test/queue'
import { shownAccuracy } from '../test/stats'
import { colors, font, media, radius, space } from '../tokens.stylex'

export const Route = createFileRoute('/falling')({ component: FallingPage })

/** Longer words don't fit beside each other. */
const MAX_LENGTH = 10
/** After a longer gap, such as in a tab in the background, the game goes on where it was. */
const MAX_FRAME = 100
/** Words offered for the next place, so that one of them starts with a character that's free. */
const OFFER = 12

function wordsOf(pool: FallingPool): () => string {
  if (pool === 'weak') {
    let left: string[] = []
    return () => {
      if (left.length === 0) left = weakKeyWords(keyStatsStore.get())
      return left.pop() ?? ''
    }
  }
  const words = topics.find(({ id }) => id === pool)?.words ?? wordsByLevel.common
  return createQueue(words.filter((word) => word.length > 1 && word.length <= MAX_LENGTH))
}

type Finished = { state: FallingState; savedAs: string; isBest: boolean }

function FallingPage() {
  const { pool } = useStore(fallingStore)
  const [playing, setPlaying] = useState(false)
  const [finished, setFinished] = useState<Finished>()

  if (playing) {
    return (
      <Game
        pool={pool}
        onDone={(state) => {
          const { best } = fallingStore.get()
          if (state.score > best) fallingStore.set({ pool, best: state.score })
          const savedAs = saveGame({
            // Without a key pressed, nobody was playing.
            dailySeconds: state.times.length
              ? Math.round((state.clock - longPauses([...state.times, state.clock])) / 10) / 100
              : 0,
            accuracy: fallingAccuracy(state),
            words: fallingWords(state),
          })
          setFinished({ state, savedAs, isBest: state.score > best })
          setPlaying(false)
        }}
      />
    )
  }
  const start = () => setPlaying(true)
  return finished ? <Outcome {...finished} onStart={start} /> : <Intro onStart={start} />
}

function PoolChoice() {
  const store = useStore(fallingStore)
  return (
    <label {...stylex.props(styles.pool)}>
      Words
      <select
        value={store.pool}
        onChange={(event) => fallingStore.set({ ...store, pool: event.target.value })}
        {...stylex.props(styles.select)}
      >
        <option value="common">Common words</option>
        <option value="weak">With your weak keys</option>
        <optgroup label="Topics">
          {topics.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  )
}

function Intro({ onStart }: { onStart: () => void }) {
  const { best } = useStore(fallingStore)
  return (
    <>
      <PageTitle note="Type each word before it lands. Its first letter picks it, and Backspace lets go of it. The words get faster, and the game ends when three have landed.">
        Falling words
      </PageTitle>
      <div {...stylex.props(styles.start)}>
        <PoolChoice />
        <Button look="primary" onClick={onStart}>
          Start
        </Button>
        {best > 0 && <span {...stylex.props(styles.muted)}>Your best: {best}</span>}
      </div>
    </>
  )
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const useReducedMotion = () =>
  useSyncExternalStore(
    (changed) => {
      reducedMotion.addEventListener('change', changed)
      return () => reducedMotion.removeEventListener('change', changed)
    },
    () => reducedMotion.matches,
  )

function Game({ pool, onDone }: { pool: FallingPool; onDone: (state: FallingState) => void }) {
  const [state, dispatch] = useReducer(reduceFalling, undefined, createFalling)
  const [nextWord] = useState(() => wordsOf(pool))
  const settings = useStore(settingsStore)
  const still = useReducedMotion()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [focused, setFocused] = useState(false)
  const [wrongShift, setWrongShift] = useState<'left' | 'right'>()
  const playing = focused && !state.over

  const tick = useEffectEvent((ms: number) =>
    dispatch({
      type: 'tick',
      ms,
      offer: wantsWord(state, ms) ? Array.from({ length: OFFER }, nextWord) : [],
      lane: Math.floor(Math.random() * LANES),
    }),
  )

  // Without the focus, keys wouldn't reach the game, so it waits.
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      tick(Math.min(MAX_FRAME, Math.max(0, now - last)))
      last = now
      frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const finished = useEffectEvent(() => onDone(state))
  useEffect(() => {
    if (state.over) finished()
  }, [state.over])

  const press = (char: string) => dispatch({ type: 'press', char })
  const release = () => dispatch({ type: 'release' })

  return (
    <div {...stylex.props(styles.game)}>
      <div {...stylex.props(styles.top)}>
        <span {...stylex.props(styles.score)}>{state.score}</span>
        <span role="status" {...stylex.props(styles.muted)}>
          {wrongShift ? `Hold the ${wrongShift} Shift for that key` : state.slipped ? 'Wrong key' : ''}
        </span>
        <span role="img" aria-label={`${state.lives} of ${LIVES} lives`} {...stylex.props(styles.lives)}>
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart key={i} size={20} {...stylex.props(i < state.lives ? styles.life : styles.lost)} />
          ))}
        </span>
      </div>
      <div {...stylex.props(styles.field)}>
        {state.falling.map(({ id, word, lane, total, left }) => (
          <span
            key={id}
            lang="ne"
            data-falling
            {...stylex.props(
              styles.word(
                `${(lane / (LANES - 1)) * 100}%`,
                still ? `${(id % 6) * 16}%` : `${(1 - left / total) * 100}%`,
              ),
              id === state.target && styles.target,
              // The last third, as a warning that doesn't depend on seeing it move.
              left / total < 1 / 3 && styles.late,
            )}
          >
            <Word word={word} typed={id === state.target ? state.typed : ''} current />
            {still && <span {...stylex.props(styles.seconds)}>{Math.ceil(left / 1000)} s</span>}
          </span>
        ))}
        <KeyInput
          inputRef={inputRef}
          label="Type the falling words"
          hasKeyboard={settings.keyboard}
          oppositeShift={settings.oppositeShift}
          focused={focused}
          onFocusChange={setFocused}
          onWrongShift={setWrongShift}
          onPress={press}
          onBackspace={release}
          onRestart={() => inputRef.current?.blur()}
        />
        {!focused && <div {...stylex.props(styles.paused)}>Paused. Click here or press any key to go on.</div>}
      </div>
      <div {...stylex.props(styles.actions)}>
        <Button onClick={() => dispatch({ type: 'end' })}>End game</Button>
      </div>
      {settings.keyboard && (
        <Keyboard next={nextFallingChar(state) ?? ''} weak={[]} onPress={press} onBackspace={release} />
      )}
    </div>
  )
}

function Outcome({ state, savedAs, isBest, onStart }: Finished & { onStart: () => void }) {
  const { best } = useStore(fallingStore)
  const [asked, setAsked] = useState<string>()
  const reward = findReward(savedAs)
  const missed = [...new Set(state.missed)]
  return (
    <div {...stylex.props(styles.outcome)}>
      <PageTitle note={isBest ? 'Your best score so far.' : best > 0 && `Your best: ${best}`}>
        Falling words: {state.score} points
      </PageTitle>
      {reward && <RewardPanel resultId={savedAs} reward={reward} />}
      <dl {...stylex.props(styles.stats)}>
        <Stat label="Words caught" value={String(state.caught.length)} />
        <Stat label="Accuracy" value={`${shownAccuracy(fallingAccuracy(state))}%`} />
      </dl>
      <div {...stylex.props(styles.start)}>
        <PoolChoice />
        <Button look="primary" autoFocus onClick={onStart}>
          Play again
        </Button>
        <Link to="/practice" {...stylex.props(buttonStyles.base, buttonStyles.quiet)}>
          Back to practice
        </Link>
      </div>
      {missed.length > 0 && (
        <section>
          <h2 {...stylex.props(styles.title)}>Words that landed</h2>
          <div lang="ne" {...stylex.props(styles.missed)}>
            {missed.map((word) => (
              <Button key={word} aria-haspopup="dialog" onClick={() => setAsked(word)}>
                {word}
              </Button>
            ))}
          </div>
          {state.times.length > 0 && (
            <p {...stylex.props(styles.muted)}>They come back in tomorrow's review. Select one to see what it means.</p>
          )}
        </section>
      )}
      <MeaningDialog word={asked} onClose={() => setAsked(undefined)} />
    </div>
  )
}

const styles = stylex.create({
  game: { display: 'grid', gap: space[3], gridTemplateColumns: 'minmax(0, 1fr)', marginBlock: 'auto' },
  top: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space[4], minHeight: 36 },
  score: { fontSize: font.xl, fontWeight: 600, color: colors.accent, fontVariantNumeric: 'tabular-nums' },
  muted: { fontSize: font.sm, color: colors.muted },
  lives: { display: 'inline-flex', gap: space[1] },
  life: { color: colors.error, fill: colors.error },
  lost: { color: colors.border },
  field: {
    position: 'relative',
    // What the five rows of the keyboard (see Keyboard.tsx) and everything else leave.
    height: 'clamp(200px, 100dvh - 5 * clamp(46px, 12vh - 46px, 68px) - 310px, 460px)',
    // The words are placed by their top, so this is where the last line of them goes.
    paddingBottom: 48,
    boxSizing: 'content-box',
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 3,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.error,
  },
  word: (left: string, top: string) => ({
    position: 'absolute',
    left,
    // Of the height without the padding.
    top: `calc((100% - 48px) * ${parseFloat(top) / 100})`,
    // The outer lanes end at the edges, however long the word is.
    transform: `translateX(-${left})`,
    paddingInline: space[2],
    borderRadius: radius.md,
    fontSize: { default: '1.6rem', [media.narrow]: '1.15rem' },
    lineHeight: '48px',
    whiteSpace: 'nowrap',
    color: colors.foreground,
  }),
  target: { zIndex: 1, color: colors.muted, backgroundColor: colors.background },
  late: { boxShadow: `inset 0 -2px 0 ${colors.error}` },
  seconds: { marginLeft: space[2], fontSize: font.sm, color: colors.muted },
  paused: {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    placeItems: 'center',
    padding: space[4],
    textAlign: 'center',
    backgroundColor: `color-mix(in oklab, ${colors.surface} 85%, transparent)`,
    pointerEvents: 'none',
  },
  actions: { display: 'flex', justifyContent: 'center' },
  start: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space[4] },
  pool: { display: 'inline-flex', alignItems: 'center', gap: space[2], fontSize: font.sm },
  select: {
    minHeight: 38,
    paddingInline: space[3],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    color: colors.foreground,
    font: 'inherit',
  },
  outcome: { display: 'grid', gap: space[6], gridTemplateColumns: 'minmax(0, 1fr)' },
  stats: { display: 'flex', flexWrap: 'wrap', columnGap: space[12], rowGap: space[4], margin: 0 },
  title: { marginTop: 0, marginBottom: space[3], fontSize: font.base, fontWeight: 600 },
  missed: { display: 'flex', flexWrap: 'wrap', gap: space[2], marginBottom: space[3] },
})
