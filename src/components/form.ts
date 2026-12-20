import { createFormHook } from '@tanstack/react-form'
import { ChoiceField, NumberField, SwitchField, TextareaField, TextField } from './fields'
import { fieldContext, formContext } from './form-context'

/** TanStack Form with this app's fields attached: `<form.AppField>{(field) => <field.SwitchField … />}`. */
export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { SwitchField, ChoiceField, NumberField, TextareaField, TextField },
  formComponents: {},
})
