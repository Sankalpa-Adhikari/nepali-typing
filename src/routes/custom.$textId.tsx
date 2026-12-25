import * as stylex from '@stylexjs/stylex'
import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useState } from 'react'
import { TextForm } from '../components/TextForm'
import { textsStore } from '../storage/texts'

/** Edits a text, or adds one at /custom/new. */
export const Route = createFileRoute('/custom/$textId')({ component: EditPage })

function EditPage() {
  const { textId } = Route.useParams()
  // Read once, so that another tab can't change it under your hands.
  const [text] = useState(() => textsStore.get().find((t) => t.id === textId))
  if (!text && textId !== 'new') return <Navigate to="/custom" replace />
  return (
    <>
      {/* The form speaks for itself, except to a screen reader. */}
      <h1 {...stylex.props(styles.hidden)}>{text ? 'Edit text' : 'New text'}</h1>
      <TextForm text={text} />
    </>
  )
}

const styles = stylex.create({
  hidden: { position: 'absolute', width: 1, height: 1, margin: 0, overflow: 'hidden', clipPath: 'inset(50%)' },
})
