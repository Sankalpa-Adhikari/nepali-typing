import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import type { Result } from '../storage/results'
import { shownAccuracy } from '../test/stats'
import { colors, font, radius, space } from '../tokens.stylex'
import { Button } from './ui'

/** Copies a daily challenge as text to send to a friend, who gets the same words that day. */
export function CopyResult({ result }: { result: Result }) {
  const [state, setState] = useState<'copied' | 'failed'>()
  const date = new Date(result.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const text = [
    `बाँदर टाइप daily challenge, ${date}: ${Math.round(result.wpm)} WPM, ${shownAccuracy(result.accuracy)}% accuracy`,
    `${window.location.origin}${import.meta.env.BASE_URL}?mode=challenge`,
  ].join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed') // not allowed, or not over HTTPS
    }
  }

  return (
    <div {...stylex.props(styles.row)}>
      <Button onClick={() => void copy()}>Copy result</Button>
      <span role="status" {...stylex.props(styles.note)}>
        {state === 'copied' && 'Copied. Friends get the same words today.'}
        {state === 'failed' && "Couldn't copy. Here it is to copy yourself:"}
      </span>
      {state === 'failed' && <pre {...stylex.props(styles.text)}>{text}</pre>}
    </div>
  )
}

const styles = stylex.create({
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space[3] },
  note: { fontSize: font.sm, color: colors.muted },
  text: {
    width: '100%',
    margin: 0,
    padding: space[3],
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    fontFamily: 'inherit',
    fontSize: font.sm,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
})
