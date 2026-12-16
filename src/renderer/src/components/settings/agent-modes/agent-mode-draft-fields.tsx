import React, { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

type DraftFieldProps = {
  id?: string
  value: string
  /** Called once per edit, on blur (or Enter in a single-line field), only when the text changed. */
  onCommit: (value: string) => void
  placeholder?: string
  className?: string
  /** `code` for opaque ids such as model names. */
  variant?: 'default' | 'code'
}

// Typing edits a local draft; settings (and the disk) see one normalized write per edit, not per keystroke.
function useDraft(value: string, onCommit: (value: string) => void) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    // A saved value changed underneath (mode switch, import, reset): show it instead of the stale draft.
    setSeen(value)
    setDraft(value)
  }
  const commit = (): void => {
    if (draft !== value) {
      onCommit(draft)
    }
  }
  return { draft, setDraft, commit }
}

export function DraftInput({
  id,
  value,
  onCommit,
  placeholder,
  className,
  variant
}: DraftFieldProps): React.JSX.Element {
  const { draft, setDraft, commit } = useDraft(value, onCommit)
  return (
    <Input
      id={id}
      variant={variant}
      value={draft}
      placeholder={placeholder}
      className={className}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          commit()
        }
      }}
    />
  )
}

export function DraftTextarea({
  id,
  value,
  onCommit,
  placeholder,
  className,
  rows
}: DraftFieldProps & { rows?: number }): React.JSX.Element {
  const { draft, setDraft, commit } = useDraft(value, onCommit)
  return (
    <Textarea
      id={id}
      value={draft}
      placeholder={placeholder}
      className={className}
      rows={rows}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
    />
  )
}
