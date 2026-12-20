import * as stylex from '@stylexjs/stylex'
import { useRef, useState } from 'react'
import { applyBackup, type Backup, downloadBackup, readBackup } from '../storage/backup'
import { colors, font, space } from '../tokens.stylex'
import { Dialog, DialogActions } from './Dialog'
import { Button } from './ui'

const count = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'result' : 'results'}`

/** Saves everything the app keeps to a file, and reads it back. */
export function BackupSection({ onImported }: { onImported: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [backup, setBackup] = useState<Backup>()
  const [message, setMessage] = useState<{ text: string; error: boolean }>()

  async function choose(file: File) {
    const read = readBackup(await file.text())
    setBackup(read)
    if (read) {
      setMessage(undefined)
      dialog.current?.showModal()
    } else setMessage({ text: `${file.name} isn't a backup from this app. Nothing was changed.`, error: true })
  }

  function apply() {
    if (!backup) return
    dialog.current?.close()
    const kept = applyBackup(backup)
    onImported()
    setMessage(
      kept
        ? { text: `Imported. ${count(backup.newResults)} added to your history.`, error: false }
        : {
            text: "The browser's storage is full or blocked, so this will be lost when you close the page.",
            error: true,
          },
    )
  }

  return (
    <section {...stylex.props(styles.section)}>
      <h2 {...stylex.props(styles.title)}>Backup</h2>
      <p {...stylex.props(styles.help)}>
        Your history and settings exist only in this browser. Export them to a file to keep them safe or move them to
        another device.
      </p>
      <div {...stylex.props(styles.buttons)}>
        <Button onClick={downloadBackup}>Export</Button>
        <Button onClick={() => fileInput.current?.click()}>Import</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = '' // so that the same file can be chosen again
            if (file) void choose(file)
          }}
        />
      </div>
      <p role="status" {...stylex.props(styles.message, message?.error && styles.error)}>
        {message?.text}
      </p>
      <Dialog ref={dialog} title="Import this backup?">
        {backup && (
          <p {...stylex.props(styles.text)}>
            It has {count(backup.results.length)}, {backup.newResults.toLocaleString('en')} of them new. New results are
            added to your history and daily progress, and custom texts to yours. Your settings, key statistics and
            lesson progress are replaced by the ones in the file.
          </p>
        )}
        <DialogActions>
          <Button onClick={() => dialog.current?.close()}>Cancel</Button>
          <Button look="primary" onClick={apply}>
            Import
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  )
}

const styles = stylex.create({
  section: { marginTop: space[12] },
  title: { margin: 0, fontSize: font.lg, fontWeight: 600 },
  help: { marginTop: space[1], marginBottom: space[4], maxWidth: '62ch', fontSize: font.sm, color: colors.muted },
  buttons: { display: 'flex', gap: space[3] },
  message: { minHeight: '1.5em', marginBlock: space[3], fontSize: font.sm },
  error: { color: colors.error },
  text: { margin: 0 },
})
