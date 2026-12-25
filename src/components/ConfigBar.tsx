import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import { SlidersHorizontal } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import {
  amounts,
  describeConfig,
  makeConfig,
  modes,
  type PracticeKind,
  type TestConfig,
  textIdOf,
  usesWords,
} from '../test/config'
import type { TypedText } from '../storage/results'
import { useStore } from '../storage/store'
import { textsStore } from '../storage/texts'
import type { WordLevel } from '../nepali/words'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { CustomAmount } from './CustomAmount'
import { Dialog, DialogActions } from './Dialog'
import { Segmented } from './Segmented'
import { toggleStyles } from './toggle-styles'
import { Button } from './ui'
import { pickText } from '../test/texts'
import { capitalize } from '../util'

// Without icons, which there is no room for in one row.
const modeOptions = modes.map((mode) => ({ value: mode, label: capitalize(mode) }))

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
            text={textIdOf(draft) === textIdOf(config) && draft.mode === config.mode ? text : undefined}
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
          // Between custom and document, the text stays the same.
          onChange={(mode) => {
            const text = textIdOf(config)
            onChange(makeConfig(mode, mode === 'custom' ? text : undefined, { ...config, text }))
          }}
        />
      </Card>
      <Card label={config.mode === 'custom' ? 'Text' : 'Length'}>
        {config.mode === 'practice' ? (
          <span {...stylex.props(styles.practice)}>{practising[config.amount]}</span>
        ) : config.mode === 'challenge' ? (
          <span {...stylex.props(styles.practice)}>Daily challenge</span>
        ) : config.mode === 'custom' ? (
          <TextChoice value={config.amount} text={text} onChange={(id) => onChange(makeConfig('custom', id, config))} />
        ) : (
          <>
            {/* The minutes of a document and the lengths of quotes say it themselves. */}
            {(config.mode === 'time' || config.mode === 'words') && (
              <span aria-hidden {...stylex.props(styles.unit)}>
                {config.mode === 'time' ? 'Seconds' : 'Words'}:
              </span>
            )}
            <Segmented
              look="plain"
              label={
                { time: 'Seconds', words: 'Number of words', quote: 'Quote length', document: 'Minutes' }[config.mode]
              }
              options={amounts[config.mode].map((amount) => ({
                value: amount,
                label: config.mode === 'document' ? `${Number(amount) / 60} min` : String(amount),
              }))}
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
      {config.mode === 'document' ? (
        <Card label="Text">
          <TextChoice passages value={config.text} text={text} onChange={(id) => onChange({ ...config, text: id })} />
        </Card>
      ) : config.mode === 'custom' ? null : (
        <>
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
      )}
    </>
  )
}

type TextChoiceProps = {
  /** The id of the chosen text; null is the app's own passages, or in a custom test the text used last. */
  value: string | null
  onChange: (id: string | null) => void
  /** The text being typed, which may have been deleted since. */
  text?: TypedText
  /** The app's own passages can be chosen too. */
  passages?: boolean
}

/** What to type in a custom or document test. Takes the place of the word list, which they don't have. */
function TextChoice({ value, onChange, text, passages = false }: TextChoiceProps) {
  const texts = useStore(textsStore)
  const chosen = value ?? (passages ? '' : (pickText(texts, null)?.id ?? ''))
  const isGone = chosen !== '' && !texts.some(({ id }) => id === chosen)
  return (
    <>
      {(passages || texts.length > 0 || isGone) && (
        <select
          aria-label={passages ? 'Text to copy' : 'Text to type'}
          value={chosen}
          onChange={(event) => onChange(event.target.value || null)}
          {...stylex.props(styles.select)}
        >
          {passages && <option value="">Passages from this app</option>}
          {isGone && <option value={chosen}>{text?.name ?? 'Deleted text'}</option>}
          {texts
            .toSorted((a, b) => b.usedAt - a.usedAt)
            .map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
        </select>
      )}
      {text && text.count > 1 && (
        <span {...stylex.props(styles.part)}>
          part {text.number} of {text.count}
        </span>
      )}
      <Link to="/custom" {...stylex.props(styles.link)}>
        All texts
      </Link>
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
  unit: { paddingLeft: space[2], fontSize: font.xs, color: colors.muted },
  select: {
    width: 220,
    minWidth: 0,
    paddingInline: space[2],
    paddingBlock: 5,
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    fontSize: font.sm,
  },
  part: { paddingLeft: space[3], fontSize: font.sm, whiteSpace: 'nowrap', color: colors.muted },
  link: { paddingInline: space[3], paddingBlock: 5, fontSize: font.sm, color: colors.accent },
})
