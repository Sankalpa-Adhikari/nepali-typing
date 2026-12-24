import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react'
import { buttonStyles } from '../components/button-styles'
import { Keyboard } from '../components/Keyboard'
import { KeyInput } from '../components/KeyInput'
import { RewardPanel } from '../components/RewardPanel'
import { Button, PageTitle } from '../components/ui'
import { splitClusters } from '../nepali/clusters'
import { gameWords } from '../nepali/game-words'
import { loadMeanings } from '../nepali/meanings'
import otherSpellings from '../nepali/other-spellings.json'
import { findReward, saveGame } from '../storage/results'
import { settingsStore } from '../storage/settings'
import { useStore } from '../storage/store'
import { longPauses } from '../test/counting'
import {
  type Answer,
  createGuess,
  guessAccuracy,
  guessedWords,
  type GuessKind,
  guessKinds,
  type GuessState,
  pickQuestions,
  type Question,
  reduceGuess,
} from '../test/guess'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { at } from '../util'

export const Route = createFileRoute('/guess')({
  validateSearch: (search): { kind: GuessKind } => ({
    kind: guessKinds.find((kind) => kind === search.kind) ?? 'meaning',
  }),
  loader: () => loadMeanings(),
  component: GuessPage,
})

const titles: Record<GuessKind, string> = { meaning: 'Guess the word', spelling: 'Fill in the spelling' }
const ambiguous = new Set(otherSpellings)

type Finished = { state: GuessState; savedAs: string }

function GuessPage() {
  const { kind } = Route.useSearch()
  // Another kind starts over.
  return <Rounds key={kind} kind={kind} />
}

function Rounds({ kind }: { kind: GuessKind }) {
  const meanings = Route.useLoaderData()
  const [finished, setFinished] = useState<Finished>()
  if (finished) return <Outcome kind={kind} {...finished} onAgain={() => setFinished(undefined)} />
  return (
    <Game
      kind={kind}
      pick={() => pickQuestions(kind, { words: gameWords, meanings, ambiguous })}
      onDone={(state) => {
        const total = state.times.at(-1) ?? 0
        const savedAs = saveGame({
          dailySeconds: Math.round((total - longPauses(state.times)) / 10) / 100,
          accuracy: guessAccuracy(state),
          words: guessedWords(state),
        })
        setFinished({ state, savedAs })
      }}
    />
  )
}

type GameProps = { kind: GuessKind; pick: () => Question[]; onDone: (state: GuessState) => void }

function Game({ kind, pick, onDone }: GameProps) {
  const [state, dispatch] = useReducer(reduceGuess, undefined, () => createGuess(pick()))
  const [started] = useState(() => performance.now())

  const finished = useEffectEvent(() => onDone(state))
  useEffect(() => {
    if (state.phase === 'done') finished()
  }, [state.phase])

  if (state.phase === 'done') return null
  const now = () => performance.now() - started
  return (
    <Asking
      kind={kind}
      state={state}
      onPress={(char) => dispatch({ type: 'press', char, at: now() })}
      onBackspace={(wholeWord = false) => dispatch({ type: 'backspace', wholeWord })}
      onHint={() => dispatch({ type: 'hint', at: now() })}
      onShow={() => dispatch({ type: 'show', at: now() })}
    />
  )
}

type AskingProps = {
  kind: GuessKind
  state: GuessState
  onPress: (char: string) => void
  onBackspace: (wholeWord?: boolean) => void
  onHint: () => void
  onShow: () => void
}

function Asking({ kind, state, onPress, onBackspace, onHint, onShow }: AskingProps) {
  const { phase, typed, hint, wrong, index, questions } = state
  const { word, meaning, choice } = at(questions, index)
  const settings = useStore(settingsStore)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [focused, setFocused] = useState(false)
  const [wrongShift, setWrongShift] = useState<'left' | 'right'>()

  // Nothing is lit while asking, as that would give the word away.
  const next =
    phase === 'solved' ? ' ' : phase === 'asking' ? '' : word.startsWith(typed) ? word[typed.length] : undefined
  const message = wrongShift
    ? `Hold the ${wrongShift} Shift for that key`
    : phase === 'solved'
      ? 'Right! Press Space to go on.'
      : phase === 'shown'
        ? 'Type it once to go on.'
        : wrong > 0
          ? 'Not that one. Try again.'
          : ''

  function help(action: () => void) {
    action()
    inputRef.current?.focus()
  }

  return (
    <div {...stylex.props(styles.game)}>
      <div {...stylex.props(styles.top)}>
        <h1 {...stylex.props(styles.title)}>{titles[kind]}</h1>
        <span {...stylex.props(styles.muted)}>
          {index + 1} of {questions.length}
        </span>
      </div>
      <p lang="ne" data-testid="meaning" {...stylex.props(styles.meaning)}>
        {meaning}
      </p>
      <div {...stylex.props(styles.prompt)}>
        {phase === 'shown' || phase === 'solved' ? (
          <span lang="ne" data-testid="answer">
            {word}
          </span>
        ) : choice ? (
          <span lang="ne" {...stylex.props(styles.choice)}>
            {choice.before}
            <span {...stylex.props(styles.options)}>
              {choice.options.map((option) => (
                <span key={option}>{option}</span>
              ))}
            </span>
            {choice.after}
          </span>
        ) : (
          hint && <span lang="ne">{splitClusters(word)[0]}…</span>
        )}
      </div>
      <div {...stylex.props(styles.box, focused && styles.boxFocused, phase === 'solved' && styles.boxSolved)}>
        <span lang="ne" {...stylex.props(styles.typed)}>
          {typed}
          <span {...stylex.props(styles.caret, !focused && styles.hidden)} />
        </span>
        <KeyInput
          inputRef={inputRef}
          label="Type the word"
          hasKeyboard={settings.keyboard}
          oppositeShift={settings.oppositeShift}
          focused={focused}
          onFocusChange={setFocused}
          onWrongShift={setWrongShift}
          onPress={onPress}
          onBackspace={onBackspace}
          onRestart={() => onBackspace(true)}
        />
      </div>
      <p role="status" {...stylex.props(styles.message)}>
        {message}
      </p>
      <div {...stylex.props(styles.actions, phase !== 'asking' && styles.hidden)}>
        {!choice && (
          <Button disabled={hint || phase !== 'asking'} onClick={() => help(onHint)}>
            Show the first letter
          </Button>
        )}
        <Button disabled={phase !== 'asking'} onClick={() => help(onShow)}>
          Show the word
        </Button>
      </div>
      {settings.keyboard && <Keyboard next={next} weak={[]} onPress={onPress} onBackspace={() => onBackspace()} />}
    </div>
  )
}

const answerNames: Record<Answer, string> = { right: 'Right', helped: 'With help', shown: 'Shown' }

function Outcome({ kind, state, savedAs, onAgain }: Finished & { kind: GuessKind; onAgain: () => void }) {
  const reward = findReward(savedAs)
  const right = state.answers.filter((answer) => answer === 'right').length
  const shown = state.answers.includes('shown')
  return (
    <div {...stylex.props(styles.outcome)}>
      <PageTitle note={shown ? "The words that had to be shown come back in tomorrow's review." : undefined}>
        {titles[kind]}: {right} of {state.questions.length} right
      </PageTitle>
      {reward && <RewardPanel resultId={savedAs} reward={reward} />}
      <div {...stylex.props(styles.buttons)}>
        <Button look="primary" autoFocus onClick={onAgain}>
          Play again
        </Button>
        <Link to="/practice" {...stylex.props(buttonStyles.base, buttonStyles.quiet)}>
          Back to practice
        </Link>
      </div>
      <dl {...stylex.props(styles.words)}>
        {state.questions.map(({ word, meaning }, i) => (
          <div key={word} {...stylex.props(styles.entry)}>
            <dt lang="ne" {...stylex.props(styles.word)}>
              {word}
            </dt>
            <dd {...stylex.props(styles.sense)}>
              <span lang="ne">{meaning}</span>
              <span {...stylex.props(styles.answer, state.answers[i] === 'right' && styles.right)}>
                {answerNames[at(state.answers, i)]}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const styles = stylex.create({
  game: {
    display: 'grid',
    justifyItems: 'center',
    gap: space[4],
    gridTemplateColumns: 'minmax(0, 1fr)',
    marginBlock: 'auto',
    textAlign: 'center',
  },
  top: { display: 'flex', alignItems: 'baseline', gap: space[4] },
  title: { margin: 0, fontSize: font.lg, fontWeight: 650 },
  muted: { color: colors.muted, fontSize: font.sm },
  // Room for the longest meanings, so nothing below it moves from one word to the next.
  meaning: {
    display: 'grid',
    alignItems: 'center',
    minHeight: { default: '3.4em', [media.narrow]: '6.8em' },
    maxWidth: '60ch',
    margin: 0,
    fontSize: font.lg,
    lineHeight: 1.7,
  },
  prompt: { minHeight: 56, fontSize: font.xl, lineHeight: '56px', color: colors.accent },
  choice: { display: 'inline-flex', alignItems: 'center', gap: space[1], color: colors.foreground },
  options: {
    display: 'inline-flex',
    gap: space[4],
    paddingInline: space[4],
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.accent,
  },
  box: {
    position: 'relative',
    width: '100%',
    maxWidth: 420,
    height: 68,
    borderRadius: radius.lg,
    boxShadow: `inset 0 0 0 2px ${colors.border}`,
  },
  boxFocused: { boxShadow: `inset 0 0 0 2px ${colors.accent}` },
  boxSolved: { backgroundColor: colors.surface },
  typed: { fontSize: font.xl, lineHeight: '68px', whiteSpace: 'pre' },
  caret: {
    display: 'inline-block',
    width: 3,
    height: '1.2em',
    marginLeft: 2,
    borderRadius: 2,
    backgroundColor: colors.accent,
    verticalAlign: 'text-bottom',
  },
  hidden: { visibility: 'hidden' },
  message: { minHeight: '1.5em', margin: 0, color: colors.muted },
  actions: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: space[3] },
  outcome: { display: 'grid', gap: space[6], gridTemplateColumns: 'minmax(0, 1fr)' },
  buttons: { display: 'flex', flexWrap: 'wrap', gap: space[3] },
  words: { margin: 0 },
  entry: {
    display: 'grid',
    gridTemplateColumns: { default: '180px minmax(0, 1fr)', [media.narrow]: 'minmax(0, 1fr)' },
    columnGap: space[5],
    paddingBlock: space[3],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
  },
  word: { fontSize: font.lg },
  sense: { display: 'flex', justifyContent: 'space-between', gap: space[4], margin: 0, lineHeight: 1.7 },
  answer: { flexShrink: 0, fontSize: font.sm, color: colors.muted },
  right: { color: colors.accent, fontWeight: 600 },
})
