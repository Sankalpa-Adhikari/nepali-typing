import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { Clock, PencilLine, Quote, SlidersHorizontal, WholeWord } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import {
  amounts,
  describeConfig,
  makeConfig,
  modes,
  type PracticeKind,
  type TestConfig,
  usesWords,
} from '../test/config'
import type { TypedText } from '../storage/results'
import type { WordLevel } from '../nepali/words'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { CustomAmount } from './CustomAmount'
import { Dialog, DialogActions } from './Dialog'
import { Segmented } from './Segmented'
import { toggleStyles } from './toggle-styles'
import { Button } from './ui'
import { capitalize } from '../util'

const icons = { time: Clock, words: WholeWord, quote: Quote, custom: PencilLine }
const modeOptions = modes.map((mode) => {
  const Icon = icons[mode]
  return { value: mode, label: capitalize(mode), icon: <Icon size={15} aria-hidden /> }
})

const levelOptions: { value: WordLevel; label: string }[] = [
  { value: 'common', label: 'Common' },
  { value: 'extended', label: 'Extended' },
  { value: 'hard', label: 'Hard' },
  { value: 'phrases', label: 'Phrases' },
]

const practising: Record<PracticeKind, string> = {
  missed: 'Practising missed and slow words',
  weak: 'Practising weak keys',
  review: 'Reviewing words you missed',
  today: 'Word of the day',
}

type Config = Exclude<TestConfig, { mode: 'lesson' }>
type Props = {
  config: Config
  onChange: (config: TestConfig) => void
  /** The custom text being typed. */ text?: TypedText
}

/** The kind of test: all choices in a row, or on a narrow screen a button that opens them. */
export function ConfigBar(props: Props) {
  return (
    <>
      <div {...stylex.props(styles.bar)}>
        <Choices {...props} />
      </div>
      <ConfigDialog {...props} />
    </>
  )
}

function ConfigDialog({ config, text, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  // Nothing changes until it's confirmed, as a new kind of test starts over and would close the dialog.
  const [draft, setDraft] = useState<Config>(config)

  return (
    <div {...stylex.props(styles.compact)}>
      <Button
        aria-haspopup="dialog"
        onClick={() => {
          setDraft(config)
          dialog.current?.showModal()
        }}
      >
        <SlidersHorizontal size={16} aria-hidden /> {capitalize(describeConfig(config))}
      </Button>
      <Dialog ref={dialog} title="Kind of test">
        <div {...stylex.props(styles.stack)}>
          <Choices
            config={draft}
            text={draft.mode === config.mode ? text : undefined}
            onChange={(next) => next.mode !== 'lesson' && setDraft(next)}
          />
        </div>
        <DialogActions>
          <Button onClick={() => dialog.current?.close()}>Cancel</Button>
          <Button
            look="primary"
            onClick={() => {
              dialog.current?.close()
              onChange(draft)
            }}
          >
            Use this
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

function Choices({ config, text, onChange }: Props) {
  // Off rather than gone for the other kinds of test, so the row stays in place.
  const fixedText = !usesWords(config.mode)
  return (
    <>
      <Card label="Kind of test">
        <Segmented<TestConfig['mode']>
          look="plain"
          label="Kind of test"
          options={modeOptions}
          value={config.mode}
          onChange={(mode) => onChange(makeConfig(mode, undefined, config))}
        />
      </Card>
      <Card label="Length">
        {config.mode === 'practice' ? (
          <span {...stylex.props(styles.practice)}>{practising[config.amount]}</span>
        ) : config.mode === 'challenge' ? (
          <span {...stylex.props(styles.practice)}>Daily challenge</span>
        ) : config.mode === 'custom' ? (
          <>
            {text && (
              <span {...stylex.props(styles.text)}>
                <span {...stylex.props(styles.textName)}>{text.name}</span>
                {text.count > 1 && (
                  <span {...stylex.props(styles.part)}>
                    part {text.number} of {text.count}
                  </span>
                )}
              </span>
            )}
            <Link to="/custom" {...stylex.props(styles.link)}>
              All texts
            </Link>
          </>
        ) : (
          <>
            <Segmented
              look="plain"
              label={{ time: 'Seconds', words: 'Number of words', quote: 'Quote length' }[config.mode]}
              options={amounts[config.mode].map((amount) => ({ value: amount, label: String(amount) }))}
              value={config.amount}
              onChange={(amount: string | number) => onChange(makeConfig(config.mode, amount, config))}
            />
            {config.mode !== 'quote' && (
              <CustomAmount
                mode={config.mode}
                amount={config.amount}
                onChange={(amount) => onChange(makeConfig(config.mode, amount, config))}
              />
            )}
          </>
        )}
      </Card>
      <Card label="Word list" off={fixedText}>
        <Segmented
          look="plain"
          label="Word list"
          options={levelOptions}
          value={config.level}
          onChange={(level) => onChange({ ...config, level })}
        />
      </Card>
      <Card label="Extras" off={fixedText}>
        <Toggle
          label="Punctuation"
          on={config.punctuation}
          onChange={(punctuation) => onChange({ ...config, punctuation })}
        />
        <Toggle label="Numbers" on={config.numbers} onChange={(numbers) => onChange({ ...config, numbers })} />
      </Card>
    </>
  )
}

/** A <fieldset>, because that can turn off everything inside it. */
function Card({ label, off = false, children }: { label: string; off?: boolean; children: ReactNode }) {
  return (
    <fieldset aria-label={label} disabled={off} {...stylex.props(styles.card, off && styles.off)}>
      {children}
    </fieldset>
  )
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      {...stylex.props(toggleStyles.base, on && toggleStyles.on)}
    >
      {label}
    </button>
  )
}

const styles = stylex.create({
  bar: {
    display: { default: 'flex', [media.narrow]: 'none' },
    flexWrap: 'wrap',
    justifyContent: 'center',
    // All four cards just fit on one line of a 1280 px window. A second line would push the keyboard down.
    gap: 6,
  },
  compact: { display: { default: 'none', [media.narrow]: 'flex' }, justifyContent: 'center' },
  stack: { display: 'grid', gap: space[2] },
  card: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    minWidth: 0,
    margin: 0,
    padding: space[1],
    borderWidth: 0,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    transitionProperty: 'opacity',
    transitionDuration: '150ms',
  },
  off: { opacity: 0.4, pointerEvents: 'none' },
  practice: { paddingInline: space[3], paddingBlock: 5, fontSize: font.sm, fontWeight: 600, color: colors.accent },
  text: {
    display: 'flex',
    alignItems: 'baseline',
    gap: space[2],
    minWidth: 0,
    paddingInline: space[3],
    fontSize: font.sm,
  },
  textName: { maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 },
  part: { whiteSpace: 'nowrap', color: colors.muted },
  link: { paddingInline: space[3], paddingBlock: 5, fontSize: font.sm, color: colors.accent },
})
