import * as stylex from '@stylexjs/stylex'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { useEffect } from 'react'
import { downloadBackup } from '../storage/backup'
import { colors, font, space } from '../tokens.stylex'
import { Button, PageTitle } from './ui'

/** Takes the place of a page that failed to load or crashed. */
export function ErrorScreen({ error }: ErrorComponentProps) {
  useEffect(() => console.error(error), [error])
  return (
    <div role="alert">
      <PageTitle note="Your history and settings are still in this browser. Reloading usually helps. If it doesn't, save a backup before you try anything else.">
        Something went wrong
      </PageTitle>
      <div {...stylex.props(styles.actions)}>
        <Button look="primary" onClick={() => window.location.reload()}>
          Reload
        </Button>
        <Button onClick={downloadBackup}>Save a backup</Button>
      </div>
      <details {...stylex.props(styles.details)}>
        <summary {...stylex.props(styles.summary)}>Technical details</summary>
        <pre {...stylex.props(styles.message)}>{error instanceof Error ? error.message : String(error)}</pre>
      </details>
    </div>
  )
}

const styles = stylex.create({
  actions: { display: 'flex', flexWrap: 'wrap', gap: space[3] },
  details: { marginTop: space[6], fontSize: font.sm, color: colors.muted },
  summary: { width: 'fit-content', cursor: 'pointer' },
  message: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
})
