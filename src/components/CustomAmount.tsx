import * as stylex from '@stylexjs/stylex'
import { Pencil } from 'lucide-react'
import { useRef } from 'react'
import { amounts, limits } from '../test/config'
import { Dialog, DialogActions } from './Dialog'
import { useAppForm } from './form'
import { toggleStyles } from './toggle-styles'
import { Button } from './ui'
import { capitalize } from '../util'

type Props = {
  mode: 'time' | 'words' | 'document'
  /** Undefined if no number is chosen. */
  amount: number | undefined
  onChange: (amount: number) => void
}

/** The pencil after the usual amounts, for another one: asks for any number within the limits. */
export function CustomAmount({ mode, amount, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const isOther = amount !== undefined && !(amounts[mode] as readonly number[]).includes(amount)
  // A document's time is asked for in minutes, though it's kept in seconds.
  const { min, max } = mode === 'document' ? { min: 1, max: limits.time.max / 60 } : limits[mode]
  const scale = mode === 'document' ? 60 : 1
  const unit = { time: 'seconds', words: 'words', document: 'minutes' }[mode]
  const shown = amount === undefined ? '' : Math.round((amount / scale) * 100) / 100

  const form = useAppForm({
    defaultValues: { amount: String(shown) },
    onSubmit: ({ value }) => {
      dialog.current?.close()
      onChange(Number(value.amount) * scale)
    },
  })

  return (
    <>
      <button
        type="button"
        aria-label={isOther ? `Other: ${shown}` : 'Other'}
        title={isOther ? `${shown} ${unit}` : `Another number of ${unit}`}
        onClick={() => {
          form.reset()
          dialog.current?.showModal()
        }}
        {...stylex.props(toggleStyles.base, toggleStyles.withIcon, isOther && toggleStyles.on)}
      >
        <Pencil size={12} aria-hidden /> {isOther && shown}
      </button>
      <Dialog ref={dialog} title={mode === 'words' ? 'Number of words' : 'Length of the test'}>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          <form.AppField
            name="amount"
            validators={{
              onSubmit: ({ value }) => {
                const n = Number(value)
                return Number.isInteger(n) && n >= min && n <= max
                  ? undefined
                  : `Enter a whole number from ${min} to ${max.toLocaleString('en')}.`
              },
            }}
          >
            {(field) => (
              <field.NumberField
                label={capitalize(unit)}
                help={`From ${min} to ${max.toLocaleString('en')}${mode === 'words' ? '' : ' (one hour)'}.`}
              />
            )}
          </form.AppField>
          <DialogActions>
            <Button onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button type="submit" look="primary">
              Use this
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  )
}
