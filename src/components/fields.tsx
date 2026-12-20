import * as stylex from '@stylexjs/stylex'
import { type ReactNode, useId } from 'react'
import { colors, font, radius, space } from '../tokens.stylex'
import { useFieldContext } from './form-context'
import { Segmented } from './Segmented'

function Row({
  label,
  help,
  children,
  htmlFor,
}: {
  label: string
  help?: string
  children: ReactNode
  htmlFor?: string
}) {
  return (
    <div {...stylex.props(styles.row)}>
      <div>
        <label htmlFor={htmlFor} {...stylex.props(styles.label)}>
          {label}
        </label>
        {help && <div {...stylex.props(styles.help)}>{help}</div>}
      </div>
      {children}
    </div>
  )
}

export function SwitchField({ label, help }: { label: string; help?: string }) {
  const field = useFieldContext<boolean>()
  const id = useId()
  return (
    <Row label={label} help={help} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={field.state.value}
        onChange={(event) => field.handleChange(event.target.checked)}
        onBlur={field.handleBlur}
        {...stylex.props(styles.switch, field.state.value && styles.switchOn)}
      />
    </Row>
  )
}

type ChoiceProps = { label: string; help?: string; options: readonly { value: string; label: string }[] }

export function ChoiceField({ label, help, options }: ChoiceProps) {
  const field = useFieldContext<string>()
  const error: unknown = field.state.meta.errors[0]
  return (
    <Row label={label} help={help}>
      <div {...stylex.props(styles.choices)}>
        <Segmented label={label} options={options} value={field.state.value} onChange={field.handleChange} />
      </div>
      {error ? (
        <p role="alert" {...stylex.props(styles.error, styles.choiceError)}>
          {String(error)}
        </p>
      ) : null}
    </Row>
  )
}

type TextProps = { label: string; help?: string; inputMode?: 'numeric'; maxLength?: number }

export function TextField({ label, help, inputMode, maxLength }: TextProps) {
  const field = useFieldContext<string>()
  const id = useId()
  const error: unknown = field.state.meta.errors[0]
  return (
    <div>
      <label htmlFor={id} {...stylex.props(styles.label)}>
        {label}
      </label>
      {help && <div {...stylex.props(styles.help)}>{help}</div>}
      <input
        id={id}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete="off"
        value={field.state.value}
        onChange={(event) => field.handleChange(event.target.value)}
        onFocus={(event) => inputMode === 'numeric' && event.target.select()}
        onBlur={field.handleBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...stylex.props(styles.textarea, styles.number, Boolean(error) && styles.textareaInvalid)}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" {...stylex.props(styles.error)}>
          {String(error)}
        </p>
      ) : null}
    </div>
  )
}

export const NumberField = (props: TextProps) => <TextField {...props} inputMode="numeric" />

export function TextareaField({ label, help }: { label: string; help?: string }) {
  const field = useFieldContext<string>()
  const id = useId()
  const error: unknown = field.state.meta.errors[0]
  return (
    <div>
      <label htmlFor={id} {...stylex.props(styles.label)}>
        {label}
      </label>
      {help && <div {...stylex.props(styles.help)}>{help}</div>}
      <textarea
        id={id}
        rows={9}
        value={field.state.value}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...stylex.props(styles.textarea, Boolean(error) && styles.textareaInvalid)}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" {...stylex.props(styles.error)}>
          {String(error)}
        </p>
      ) : null}
    </div>
  )
}

const styles = stylex.create({
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingBlock: space[4],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
  },
  label: { fontWeight: 600 },
  help: { fontSize: font.sm, color: colors.muted },
  choices: { padding: space[1], borderRadius: radius.lg, backgroundColor: colors.surface },
  switch: {
    appearance: 'none',
    flexShrink: 0,
    width: 44,
    height: 24,
    margin: 0,
    borderWidth: 0,
    borderRadius: radius.full,
    // The knob is a gradient, because an <input> can't have children.
    backgroundColor: colors.muted,
    backgroundImage: `radial-gradient(circle at center, ${colors.background} 8px, transparent 9px)`,
    backgroundSize: '24px 24px',
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'left center',
    transitionProperty: 'background-position, background-color',
    transitionDuration: '120ms',
    cursor: 'pointer',
    outlineColor: colors.accent,
  },
  switchOn: { backgroundColor: colors.accent, backgroundPosition: 'right center' },
  textarea: {
    display: 'block',
    width: '100%',
    marginTop: space[3],
    padding: space[4],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colors.muted,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    fontSize: font.lg,
    lineHeight: 1.8,
    resize: 'vertical',
    outlineColor: colors.accent,
  },
  number: { paddingBlock: space[2], paddingInline: space[3], fontSize: font.base },
  textareaInvalid: { borderColor: colors.error },
  choiceError: { flexBasis: '100%', marginBlock: 0 },
  error: { marginBlock: space[2], color: colors.error },
})
