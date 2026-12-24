import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef } from 'react'
import { findMeaning, useMeanings } from '../nepali/meanings'
import { bareWord } from '../nepali/normalize'
import { colors, font, space } from '../tokens.stylex'
import { Dialog, DialogActions } from './Dialog'
import { Button } from './ui'

/** What a word means. Open while there is a word. */
export function MeaningDialog({ word, onClose }: { word: string | undefined; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { meanings, failed } = useMeanings(word !== undefined)
  const found = word !== undefined && meanings ? findMeaning(meanings, word) : undefined

  useEffect(() => {
    if (word !== undefined) dialog.current?.showModal()
  }, [word])

  return (
    <Dialog ref={dialog} title={found?.entry ?? bareWord(word ?? '')} onClose={onClose}>
      {found ? (
        <ol lang="ne" {...stylex.props(styles.senses, found.senses.length === 1 && styles.single)}>
          {found.senses.map((sense) => (
            <li key={sense}>{sense}</li>
          ))}
        </ol>
      ) : (
        <p {...stylex.props(styles.note)}>
          {failed ? "The dictionary couldn't be loaded." : meanings ? "This word isn't in the dictionary." : 'Loading…'}
        </p>
      )}
      <DialogActions>
        <Button autoFocus onClick={() => dialog.current?.close()}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  )
}

const styles = stylex.create({
  senses: { display: 'grid', gap: space[3], margin: 0, paddingLeft: space[6], lineHeight: 1.6, fontSize: font.base },
  single: { listStyle: 'none', paddingLeft: 0 },
  note: { margin: 0, color: colors.muted },
})
