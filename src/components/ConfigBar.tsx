import * as stylex from '@stylexjs/stylex'
import { Link } from '@tanstack/react-router'
import {
  AtSign,
  CaseSensitive,
  Clock,
  FileText,
  Hash,
  Library,
  type LucideIcon,
  Quote,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react'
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
  wordLimitOf,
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

// The word lists have none: there is no room for more in one row.
const modeIcons: Record<(typeof modes)[number], LucideIcon> = {
  time: Clock,
  words: CaseSensitive,
  quote: Quote,
  custom: Wrench,
  document: FileText,
}
const modeOptions = modes.map((mode) => ({ value: mode, label: capitalize(mode), icon: modeIcons[mode] }))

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
      {config.mode !== 'document' && config.mode !== 'custom' && (
        <Card label="Extras" off={fixedText}>
          <Toggle
            label="Punctuation"
            icon={AtSign}
            on={config.punctuation}
            onChange={(punctuation) => onChange({ ...config, punctuation })}
          />
          <Toggle
            label="Numbers"
            icon={Hash}
            on={config.numbers}
            onChange={(numbers) => onChange({ ...config, numbers })}
          />
        </Card>
      )}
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
            <Segmented
              look="plain"
              label={
                { time: 'Seconds', words: 'Number of words', quote: 'Quote length', document: 'Minutes' }[config.mode]
              }
              options={amounts[config.mode].map((amount) => ({
                value: amount,
                label: config.mode === 'document' ? `${Number(amount) / 60} min` : String(amount),
                // The numbers alone don't say what they count.
                title:
                  config.mode === 'time'
                    ? `${amount} seconds`
                    : config.mode === 'words'
                      ? `${amount} words`
                      : undefined,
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
        <>
          <Card label="Text">
            <TextChoice passages value={config.text} text={text} onChange={(id) => onChange({ ...config, text: id })} />
          </Card>
          <WordLimit config={config} onChange={onChange} />
        </>
      ) : config.mode === 'custom' ? (
        <WordLimit config={config} onChange={onChange} />
      ) : (
        <Card label="Word list" off={fixedText}>
          <Segmented
            look="plain"
            label="Word list"
            options={levelOptions}
            value={config.level}
            onChange={(level) => onChange({ ...config, level })}
          />
        </Card>
      )}
    </>
  )
}

type WordLimitProps = {
  config: Extract<TestConfig, { mode: 'custom' | 'document' }>
  onChange: (config: TestConfig) => void
}

/** How many words of the text to type. */
function WordLimit({ config, onChange }: WordLimitProps) {
  const texts = useStore(textsStore)
  const inParts = config.mode === 'custom' && Boolean(pickText(texts, config.amount)?.partSize)
  const words = wordLimitOf(config)
  const choose = (next: number) => onChange({ ...config, words: next || undefined })
  return (
    <Card label="Words">
      <Segmented<number>
        look="plain"
        label="Words to type"
        options={[
          inParts
            ? { value: 0, label: 'Part', title: 'One part, as set for this text' }
            : { value: 0, label: 'All', title: 'All of the text' },
          ...amounts.words.map((amount) => ({ value: amount, label: String(amount), title: `${amount} words` })),
        ]}
        value={words ?? 0}
        onChange={choose}
      />
      <CustomAmount mode="words" amount={words} onChange={choose} />
    </Card>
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
          {passages && <option value="">App passages</option>}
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
      <Link to="/custom" aria-label="All texts" title="All texts" {...stylex.props(styles.link)}>
        <Library size={16} aria-hidden />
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

type ToggleProps = { label: string; icon: LucideIcon; on: boolean; onChange: (on: boolean) => void }

function Toggle({ label, icon: Icon, on, onChange }: ToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      {...stylex.props(toggleStyles.base, toggleStyles.withIcon, on && toggleStyles.on)}
    >
      <Icon size={12} aria-hidden /> {label}
    </button>
  )
}

const styles = stylex.create({
  bar: {
    display: { default: 'flex', [media.narrow]: 'none' },
    flexWrap: 'wrap',
    justifyContent: 'center',
    // All four cards just fit on one line of a 1280 px window.
    // A second line would push the keyboard down.
    rowGap: 6,
    columnGap: space[4],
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
  practice: {
    paddingInline: 6,
    paddingBlock: 5,
    fontSize: { default: font.xs, [media.narrow]: font.sm },
    fontWeight: 600,
    color: colors.accent,
  },
  select: {
    // A document's four cards just fit on one line, too.
    width: 172,
    minWidth: 0,
    paddingInline: space[2],
    paddingBlock: 5,
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    fontSize: font.sm,
  },
  part: { paddingLeft: space[3], fontSize: font.sm, whiteSpace: 'nowrap', color: colors.muted },
  link: { display: 'inline-flex', paddingInline: space[2], paddingBlock: 5, color: colors.accent },
})
