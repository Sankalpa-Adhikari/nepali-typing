import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Columns2, Pencil, Play, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { Dialog, DialogActions } from '../components/Dialog'
import { TextForm } from '../components/TextForm'
import { buttonStyles } from '../components/button-styles'
import { Button, PageTitle } from '../components/ui'
import { configStore } from '../storage/settings'
import { useStore } from '../storage/store'
import { deleteText, textsStore, updateText } from '../storage/texts'
import { makeConfig, toSearch, wordLimitOf } from '../test/config'
import { currentPart, type CustomText, wordCount } from '../test/texts'
import { chooseUsualTest } from '../test/run'
import { colors, font, media, space } from '../tokens.stylex'

export const Route = createFileRoute('/custom/')({ component: TextsPage })

const note = 'Paste or write any Nepali text in Unicode. It stays in this browser.'

function TextsPage() {
  const texts = useStore(textsStore)
  if (texts.length === 0)
    return (
      <>
        <PageTitle note={note}>Custom text</PageTitle>
        <TextForm />
      </>
    )
  return (
    <>
      <PageTitle
        note={note}
        action={
          <Link
            to="/custom/$textId"
            params={{ textId: 'new' }}
            aria-label="New text"
            {...stylex.props(buttonStyles.base, buttonStyles.primary)}
          >
            <Plus size={16} aria-hidden /> New
          </Link>
        }
      >
        Custom texts
      </PageTitle>
      <ul {...stylex.props(styles.list)}>
        {texts
          .toSorted((a, b) => b.usedAt - a.usedAt)
          .map((text) => (
            <Row key={text.id} text={text} />
          ))}
      </ul>
    </>
  )
}

function Row({ text }: { text: CustomText }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const words = wordCount(text.text)
  // As many words as last time, if a number was chosen above the test.
  const usual = configStore.get()
  const config = makeConfig('custom', text.id, usual)
  const { number, count } = currentPart(text, wordLimitOf(config))
  const started = number > 1
  // For as long as the last document, if that was the last test.
  const document = makeConfig('document', usual.mode === 'document' ? usual.amount : undefined, {
    ...usual,
    text: text.id,
  })
  return (
    <li {...stylex.props(styles.row)}>
      <div {...stylex.props(styles.about)}>
        <h2 {...stylex.props(styles.name)}>{text.name}</h2>
        <span {...stylex.props(styles.details)}>
          {words.toLocaleString('en')} {words === 1 ? 'word' : 'words'}
          {count > 1 && (started ? `, part ${number} of ${count} is next` : `, ${count} parts`)}
        </span>
      </div>
      <div {...stylex.props(styles.actions)}>
        <Link
          to="/"
          search={toSearch(config)}
          onClick={() => {
            updateText(text.id, { usedAt: Date.now() })
            chooseUsualTest(config)
          }}
          aria-label={`${started ? 'Continue' : 'Type'} ${text.name}`}
          {...stylex.props(buttonStyles.base, buttonStyles.quiet)}
        >
          <Play size={16} aria-hidden /> {started ? 'Continue' : 'Type'}
        </Link>
        <Link
          to="/"
          search={toSearch(document)}
          onClick={() => chooseUsualTest(document)}
          aria-label={`Type ${text.name} side by side`}
          title="Type side by side"
          {...stylex.props(buttonStyles.base, buttonStyles.icon)}
        >
          <Columns2 size={18} aria-hidden />
        </Link>
        {started && (
          <Button
            look="icon"
            aria-label={`Start ${text.name} over`}
            title="Start over"
            onClick={() => updateText(text.id, { position: 0 })}
          >
            <RotateCcw size={18} aria-hidden />
          </Button>
        )}
        <Link
          to="/custom/$textId"
          params={{ textId: text.id }}
          aria-label={`Edit ${text.name}`}
          title="Edit"
          {...stylex.props(buttonStyles.base, buttonStyles.icon)}
        >
          <Pencil size={18} aria-hidden />
        </Link>
        <Button
          look="icon"
          aria-label={`Delete ${text.name}`}
          title="Delete"
          onClick={() => dialog.current?.showModal()}
        >
          <Trash2 size={18} aria-hidden />
        </Button>
      </div>
      <Dialog ref={dialog} title="Delete this text?">
        <p {...stylex.props(styles.dialogText)}>
          This deletes “{text.name}” and your place in it. Your results stay in the history.
        </p>
        <DialogActions>
          <Button autoFocus onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button look="danger" onClick={() => deleteText(text.id)}>
            Delete text
          </Button>
        </DialogActions>
      </Dialog>
    </li>
  )
}

const styles = stylex.create({
  list: { margin: 0, padding: 0, listStyle: 'none' },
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
  about: { flexGrow: 1, flexShrink: 1, flexBasis: { default: 0, [media.narrow]: '100%' }, minWidth: 0 },
  name: {
    margin: 0,
    fontSize: font.base,
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineHeight: 1.7,
  },
  details: { fontSize: font.sm, color: colors.muted },
  actions: { display: 'flex', flexWrap: 'wrap', gap: space[1] },
  dialogText: { margin: 0 },
})
