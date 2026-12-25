import * as stylex from '@stylexjs/stylex'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { untypeable } from '../nepali/layout'
import { normalizeNepali } from '../nepali/normalize'
import { configStore } from '../storage/settings'
import { useStore } from '../storage/store'
import { newTextId, saveText, textsStore } from '../storage/texts'
import { makeConfig, toSearch } from '../test/config'
import {
  type CustomText,
  MAX_NAME,
  nameFrom,
  type PartSize,
  partSizes,
  positionAfterEdit,
  wordCount,
} from '../test/texts'
import { chooseUsualTest } from '../test/run'
import { colors, font, space } from '../tokens.stylex'
import { buttonStyles } from './button-styles'
import { useAppForm } from './form'
import { Button } from './ui'

const MAX_LENGTH = 100_000
/** Drawing every word of a longer text at once makes typing slow. */
const MAX_WHOLE = 10_000
const number = (n: number) => n.toLocaleString('en')

function validateText(raw: string): string | undefined {
  const { text } = normalizeNepali(raw)
  if (!text.trim()) return 'Enter some text to practise.'
  if (text.length > MAX_LENGTH) return `Use at most ${number(MAX_LENGTH)} characters. This is ${number(text.length)}.`
  const bad = untypeable(text)
  if (bad.length === 0) return undefined
  const list = bad.slice(0, 10).join(' ')
  return `The Romanized layout has no key for: ${list}${bad.length > 10 ? ` and ${bad.length - 10} more` : ''}. Remove or replace them.`
}

const sizeOptions = partSizes.map((size) => ({ value: String(size), label: size ? `${size} words` : 'All of it' }))

/** Adds a text, or edits the given one. */
export function TextForm({ text: old }: { text?: CustomText }) {
  const navigate = useNavigate()
  const [full, setFull] = useState(false)
  const hasTexts = useStore(textsStore).length > 0
  const form = useAppForm({
    defaultValues: { name: old?.name ?? '', text: old?.text ?? '', partSize: String(old?.partSize ?? 100) },
    onSubmitMeta: { start: true },
    onSubmit: ({ value, meta }) => {
      const text = normalizeNepali(value.text).text.trim()
      const saved: CustomText = {
        id: old?.id ?? newTextId(),
        name: value.name.trim().slice(0, MAX_NAME) || nameFrom(text),
        text,
        partSize: Number(value.partSize) as PartSize,
        position: old ? positionAfterEdit(old, text) : 0,
        usedAt: Date.now(),
      }
      const kept = saveText(saved)
      setFull(!kept)
      if (!kept) return
      if (!meta.start) return void navigate({ to: '/custom' })
      const config = makeConfig('custom', saved.id, configStore.get())
      chooseUsualTest(config)
      void navigate({ to: '/', search: toSearch(config) })
    },
  })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      {...stylex.props(styles.form)}
    >
      {/* Checked on submit; once an error shows, rechecked as it's being fixed. */}
      <div>
        <form.AppField
          name="text"
          validators={{
            onSubmit: ({ value }) => validateText(value),
            onChange: ({ value, fieldApi }) =>
              fieldApi.form.state.submissionAttempts > 0 ? validateText(value) : undefined,
          }}
        >
          {(field) => <field.TextareaField label="Text to type" />}
        </form.AppField>
        <form.Subscribe selector={(state) => state.values.text}>
          {(text) => (
            <>
              <p {...stylex.props(styles.note)}>{number(wordCount(text))} words</p>
              <Replacements text={text} />
            </>
          )}
        </form.Subscribe>
      </div>
      <form.AppField name="name">
        {(field) => (
          <field.TextField label="Name" help="Left empty, it's named after its first words." maxLength={MAX_NAME} />
        )}
      </form.AppField>
      <form.AppField
        name="partSize"
        validators={{
          onChangeListenTo: ['text'],
          onChange: ({ value, fieldApi }) =>
            value === '0' && fieldApi.form.getFieldValue('text').length > MAX_WHOLE
              ? `Only texts up to ${number(MAX_WHOLE)} characters can be typed all at once. Choose parts.`
              : undefined,
        }}
      >
        {(field) => (
          <field.ChoiceField
            label="Type at a time"
            help="A longer text is split where sentences end, and you go on where you left off."
            options={sizeOptions}
          />
        )}
      </form.AppField>
      {full && (
        <p role="alert" {...stylex.props(styles.error)}>
          The browser has no room for this text. Delete another one, or shorten it.
        </p>
      )}
      <div {...stylex.props(styles.actions)}>
        <Button type="submit" look="primary">
          Start typing
        </Button>
        <Button onClick={() => void form.handleSubmit({ start: false })}>Save</Button>
        {/* Without a text, /custom is this form again. */}
        <Link to={hasTexts ? '/custom' : '/'} {...stylex.props(buttonStyles.base, buttonStyles.quiet)}>
          Cancel
        </Link>
      </div>
    </form>
  )
}

/** Says what will be different from the text as pasted. */
function Replacements({ text }: { text: string }) {
  const { changes } = normalizeNepali(text)
  if (changes.length === 0) return null
  return (
    <p {...stylex.props(styles.note)}>To match the keyboard, some characters will be replaced: {changes.join('; ')}.</p>
  )
}

const styles = stylex.create({
  form: { display: 'grid', gap: space[5], gridTemplateColumns: 'minmax(0, 1fr)' },
  note: { marginTop: space[2], marginBottom: 0, fontSize: font.sm, color: colors.muted },
  error: { margin: 0, color: colors.error },
  actions: { display: 'flex', flexWrap: 'wrap', gap: space[3] },
})
