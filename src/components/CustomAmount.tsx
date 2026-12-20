import * as stylex from '@stylexjs/stylex'
import { useRef } from 'react'
import { amounts, limits } from '../test/config'
import { Dialog, DialogActions } from './Dialog'
import { useAppForm } from './form'
import { toggleStyles } from './toggle-styles'
import { Button } from './ui'
import { capitalize } from '../util'

type Props = { mode: 'time' | 'words'; amount: number; onChange: (amount: number) => void }

/** The "Other" choice after the usual amounts: asks for any number within the limits. */
export function CustomAmount({ mode, amount, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const isOther = !(amounts[mode] as readonly number[]).includes(amount)
  const { min, max } = limits[mode]
  const unit = mode === 'time' ? 'seconds' : 'words'

  const form = useAppForm({
    defaultValues: { amount: String(amount) },
    onSubmit: ({ value }) => {
      dialog.current?.close()
      onChange(Number(value.amount))
    },
  })

  return (
    <>
      <button
        type="button"
        onClick={() => {
          form.reset()
          dialog.current?.showModal()
        }}
        {...stylex.props(toggleStyles.base, isOther && toggleStyles.on)}
      >
        {isOther ? `Other: ${amount}` : 'Other'}
      </button>
      <Dialog ref={dialog} title={mode === 'time' ? 'Length of the test' : 'Number of words'}>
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
                help={`From ${min} to ${max.toLocaleString('en')}${mode === 'time' ? ' (one hour)' : ''}.`}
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
