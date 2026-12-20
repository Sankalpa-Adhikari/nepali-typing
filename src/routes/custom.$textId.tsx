import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useState } from 'react'
import { TextForm } from '../components/TextForm'
import { PageTitle } from '../components/ui'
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
      <PageTitle>{text ? 'Edit text' : 'New text'}</PageTitle>
      <TextForm text={text} />
    </>
  )
}
