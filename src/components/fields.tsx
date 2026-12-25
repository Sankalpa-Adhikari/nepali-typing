import * as stylex from '@stylexjs/stylex'
import { type ReactNode, useId } from 'react'
import { colors, font, media, radius, space } from '../tokens.stylex'
import { useFieldContext } from './form-context'
import { Segmented } from './Segmented'

export function Row({
  label,
  help,
  children,
  htmlFor,
  small = false,
}: {
  label: string
  help?: string
  children: ReactNode
  htmlFor?: string
  /** Something small enough to stay beside the text on a phone too. */
  small?: boolean
}) {
  return (
    <div {...stylex.props(styles.row, small && styles.oneLine)}>
      <div {...stylex.props(styles.about)}>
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
    <Row label={label} help={help} htmlFor={id} small>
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

type ChoiceProps = {
  label: string
  help?: string
  options: readonly { value: string; label: string; title?: string }[]
  /** The label above the choices, for a narrow column. */
  stacked?: boolean
}

export function ChoiceField({ label, help, options, stacked = false }: ChoiceProps) {
  const field = useFieldContext<string>()
  const error: unknown = field.state.meta.errors[0]
  const content = (
    <>
      <div {...stylex.props(styles.choices)}>
        <Segmented
          label={label}
          options={options}
          value={field.state.value}
          onChange={field.handleChange}
          fill={stacked}
        />
      </div>
      {error ? (
        <p role="alert" {...stylex.props(styles.error, styles.choiceError)}>
          {String(error)}
        </p>
      ) : null}
    </>
  )
  if (stacked)
    return (
      <div {...stylex.props(styles.stacked)}>
        <div {...stylex.props(styles.label)}>{label}</div>
        {content}
      </div>
    )
  return (
    <Row label={label} help={help}>
      <div {...stylex.props(styles.control)}>{content}</div>
    </Row>
  )
}

type TextProps = {
  label: string
  help?: string
  /** Shown in the empty field instead of the label, which is then just for screen readers. */
  placeholder?: string
  inputMode?: 'numeric'
  maxLength?: number
}

export function TextField({ label, help, placeholder, inputMode, maxLength }: TextProps) {
  const field = useFieldContext<string>()
  const id = useId()
  const error: unknown = field.state.meta.errors[0]
  return (
    <div>
      {!placeholder && (
        <label htmlFor={id} {...stylex.props(styles.label)}>
          {label}
        </label>
      )}
      {help && <div {...stylex.props(styles.help)}>{help}</div>}
      <input
        id={id}
        aria-label={placeholder && label}
        placeholder={placeholder}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete="off"
        value={field.state.value}
        onChange={(event) => field.handleChange(event.target.value)}
        onFocus={(event) => inputMode === 'numeric' && event.target.select()}
        onBlur={field.handleBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...stylex.props(
          styles.textarea,
          styles.number,
          Boolean(placeholder) && styles.bare,
          Boolean(placeholder) && styles.title,
          Boolean(error) && (placeholder ? styles.bareInvalid : styles.textareaInvalid),
        )}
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

export function TextareaField({ label, help, placeholder }: Pick<TextProps, 'label' | 'help' | 'placeholder'>) {
  const field = useFieldContext<string>()
  const id = useId()
  const error: unknown = field.state.meta.errors[0]
  return (
    <div {...stylex.props(Boolean(placeholder) && styles.grow)}>
      {!placeholder && (
        <label htmlFor={id} {...stylex.props(styles.label)}>
          {label}
        </label>
      )}
      {help && <div {...stylex.props(styles.help)}>{help}</div>}
      <textarea
        id={id}
        aria-label={placeholder && label}
        placeholder={placeholder}
        rows={9}
        value={field.state.value}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...stylex.props(
          styles.textarea,
          Boolean(placeholder) && styles.bare,
          Boolean(placeholder) && styles.growing,
          Boolean(error) && (placeholder ? styles.bareInvalid : styles.textareaInvalid),
        )}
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
    flexWrap: { default: 'nowrap', [media.narrow]: 'wrap' },
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space[5],
    rowGap: space[3],
    paddingBlock: space[3],
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: colors.border,
  },
  oneLine: { flexWrap: 'nowrap' },
  about: { minWidth: 0 },
  control: { flexShrink: { default: 0, [media.narrow]: 1 } },
  label: { fontWeight: 600 },
  help: { fontSize: font.sm, color: colors.muted },
  choices: { width: 'fit-content', padding: space[1], borderRadius: radius.lg, backgroundColor: colors.surface },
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
  // Without a border, a mistake is outlined by a shadow, which doesn't move the text.
  bare: {
    marginTop: 0,
    borderWidth: 0,
    backgroundColor: colors.surface,
    '::placeholder': { color: colors.muted, opacity: 1 },
  },
  title: { paddingInline: space[4], fontWeight: 600 },
  // Takes the height that its flex container has left. Longer text scrolls inside.
  grow: { display: 'flex', flexDirection: 'column', flexGrow: 1 },
  growing: { flexGrow: 1, resize: 'none' },
  stacked: { display: 'grid', gap: space[2] },
  textareaInvalid: { borderColor: colors.error },
  bareInvalid: { boxShadow: `inset 0 0 0 1px ${colors.error}` },
  choiceError: { marginBottom: 0 },
  error: { marginBlock: space[2], color: colors.error },
})
