import * as stylex from '@stylexjs/stylex'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { BackupRow } from '../components/BackupSection'
import { useAppForm } from '../components/form'
import { Row } from '../components/fields'
import { Group } from '../components/Group'
import { ThemeMenu } from '../components/ThemeMenu'
import { Button, PageTitle } from '../components/ui'
import { defaultSettings, fontSizes, goalNames, type Settings, settingsStore } from '../storage/settings'
import type { MistakeRule } from '../test/engine'
import { isPaceWpm, type Pace, paceLimits } from '../test/pace'
import { goals } from '../test/rewards'
import { media, space } from '../tokens.stylex'
import { capitalize } from '../util'

export const Route = createFileRoute('/settings')({ component: SettingsPage })

const options = <T extends string>(values: readonly T[]) => values.map((value) => ({ value, label: capitalize(value) }))

const mistakeOptions: { value: MistakeRule; label: string }[] = [
  { value: 'free', label: 'Correct freely' },
  { value: 'stop', label: 'Stop until right' },
  { value: 'final', label: 'No Backspace' },
]

const paceOptions: { value: Pace; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'best', label: 'Your best' },
  { value: 'average', label: 'Your average' },
  { value: 'custom', label: 'Set speed' },
]

const goalOptions = goalNames.map((value) => ({
  value,
  label: value === 'off' ? 'Off' : `${capitalize(value)} ${goals[value]}`,
}))

/** A text field holds text, so the speed is turned into it. */
const toForm = (settings: Settings) => ({ ...settings, paceWpm: String(settings.paceWpm) })

function SettingsPage() {
  /** True while this form saves, which must not change what's being typed: "05" would become "5". */
  const saving = useRef(false)
  const form = useAppForm({
    defaultValues: toForm(settingsStore.get()),
    listeners: {
      onChange: ({ formApi }) => {
        const { paceWpm, ...values } = formApi.state.values
        // Half-typed numbers aren't saved.
        const wpm = isPaceWpm(Number(paceWpm)) ? Number(paceWpm) : settingsStore.get().paceWpm
        saving.current = true
        settingsStore.set({ ...values, paceWpm: wpm })
        saving.current = false
      },
    },
  })

  // Another tab may change the settings too. Without this, the next change here would write
  // the old ones back. Only what changed is taken over, so a half-typed number stays.
  useEffect(() => {
    let before = toForm(settingsStore.get())
    return settingsStore.subscribe(() => {
      const now = toForm(settingsStore.get())
      for (const name of Object.keys(now) as (keyof typeof now)[]) {
        if (!saving.current && now[name] !== before[name]) {
          form.setFieldValue(name, now[name], { dontRunListeners: true })
        }
      }
      before = now
    })
  }, [form])

  return (
    <>
      <PageTitle note="Changes are saved right away, in this browser.">Settings</PageTitle>
      <form onSubmit={(event) => event.preventDefault()}>
        <Group title="Appearance">
          {/* It saves the theme itself, and the form takes it over like a change in another tab. */}
          <Row label="Theme" help="System follows your device.">
            <ThemeMenu placement="below" />
          </Row>
          <form.AppField name="fontSize">
            {(field) => (
              <field.ChoiceField label="Text size" help="For the words you type." options={options(fontSizes)} />
            )}
          </form.AppField>
          <form.AppField name="smoothCaret">
            {(field) => <field.SwitchField label="Smooth caret" help="Glides between characters instead of jumping." />}
          </form.AppField>
        </Group>
        <Group title="While you type">
          <form.AppField name="keyboard">
            {(field) => (
              <field.SwitchField label="On-screen keyboard" help="Shows the Romanized layout and the next key." />
            )}
          </form.AppField>
          <form.AppField name="lessonKeyboard">
            {(field) => (
              <field.SwitchField label="On-screen keyboard in lessons" help="Lessons have a setting of their own." />
            )}
          </form.AppField>
          <form.AppField name="liveWpm">
            {(field) => <field.SwitchField label="Live speed" help="Shows your WPM while you type." />}
          </form.AppField>
          <form.AppField name="showTypos">
            {(field) => (
              <field.SwitchField label="Show typos" help="Puts what you typed in small letters under a mistake." />
            )}
          </form.AppField>
          <form.AppField name="meanings">
            {(field) => (
              <field.SwitchField
                label="Word meanings"
                help="Shows what each word means, in Nepali, during lessons and practice."
              />
            )}
          </form.AppField>
        </Group>
        <Group title="Strictness">
          <form.AppField name="mistakes">
            {(field) => (
              <field.ChoiceField
                label="Mistakes"
                help="“Stop until right” won't go on past a wrong key. Those tests are saved, but don't count as personal bests."
                options={mistakeOptions}
              />
            )}
          </form.AppField>
          <form.AppField name="oppositeShift">
            {(field) => (
              <field.SwitchField
                label="Opposite Shift only"
                help="Refuses a key pressed with the Shift on the same side, to train using both hands."
              />
            )}
          </form.AppField>
        </Group>
        <Group title="Speed and goals">
          <form.AppField name="pace">
            {(field) => (
              <field.ChoiceField
                label="Pace caret"
                help="A second, fainter caret to race. Best and average come from your tests of the same kind; the average is of the last 10."
                options={paceOptions}
              />
            )}
          </form.AppField>
          <form.Subscribe selector={(state) => state.values.pace}>
            {(pace) =>
              pace === 'custom' && (
                <div {...stylex.props(styles.sub)}>
                  <form.AppField
                    name="paceWpm"
                    validators={{
                      onChange: ({ value }) =>
                        isPaceWpm(Number(value))
                          ? undefined
                          : `Enter a whole number from ${paceLimits.min} to ${paceLimits.max}.`,
                    }}
                  >
                    {(field) => <field.NumberField label="Pace in WPM" />}
                  </form.AppField>
                </div>
              )
            }
          </form.Subscribe>
          <form.AppField name="dailyGoal">
            {(field) => (
              <field.ChoiceField
                label="Daily goal"
                help="XP to earn each day. A minute of accurate typing earns up to 30."
                options={goalOptions}
              />
            )}
          </form.AppField>
        </Group>
      </form>
      <Group title="Your data">
        <BackupRow onImported={() => form.reset(toForm(settingsStore.get()))} />
        <Row label="Reset settings" help="Puts everything above back as it was at first. Your history stays.">
          <Button
            onClick={() => {
              form.reset(toForm(defaultSettings))
              settingsStore.set(defaultSettings)
            }}
          >
            Restore defaults
          </Button>
        </Row>
      </Group>
    </>
  )
}

const styles = stylex.create({
  sub: { width: { default: 240, [media.narrow]: '100%' }, marginLeft: 'auto', paddingBottom: space[4] },
})
