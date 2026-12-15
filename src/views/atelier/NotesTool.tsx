import { useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import { useLibrary } from '../../lib/library'
import { blankNote, live } from '../../lib/records'
import type { PersonalNote } from '../../lib/types'
import { ToolScreen } from './DossierTool'

export function NotesTool({ onBack }: { onBack: () => void }) {
  const { notes, saveNote, removeNote, userId } = useLibrary()
  const [editing, setEditing] = useState<PersonalNote | null>(null)
  const [preview, setPreview] = useState(false)
  const saved = live(notes).sort((a, b) => b.updated_at.localeCompare(a.updated_at))

  if (!editing) {
    return (
      <ToolScreen kicker="The Atelier" title="Private notes" onBack={onBack}>
        <button className="btn btn-primary" type="button" onClick={() => setEditing(blankNote(userId))}>
          New note
        </button>
        {saved.length === 0 ? <p className="empty">Nothing saved yet.</p> : null}
        <ul className="record-list">
          {saved.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setEditing(row)}>
                <span>{row.title || 'Untitled note'}</span>
              </button>
            </li>
          ))}
        </ul>
      </ToolScreen>
    )
  }

  const draft = editing
  return (
    <ToolScreen kicker="Private notes" title={draft.title || 'New note'} onBack={() => setEditing(null)}>
      <label className="field">
        <span>Title</span>
        <input value={draft.title} onChange={(event) => setEditing({ ...draft, title: event.target.value })} />
      </label>
      <div className="mode-switch">
        <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>
          Write
        </button>
        <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>
          Preview
        </button>
      </div>
      {preview ? (
        <div className="markdown card">
          <ReactMarkdown components={{ a: SafeLink }}>{draft.body_md || '_Nothing written yet._'}</ReactMarkdown>
        </div>
      ) : (
        <label className="field">
          <span>Note</span>
          <textarea
            rows={10}
            value={draft.body_md}
            onChange={(event) => setEditing({ ...draft, body_md: event.target.value })}
          />
        </label>
      )}
      <div className="button-row">
        <button className="btn btn-primary" type="button" onClick={() => saveNote(draft)}>
          Save
        </button>
        {notes.some((row) => row.id === draft.id) ? (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              const existing = notes.find((row) => row.id === draft.id)
              if (existing) removeNote(existing)
              setEditing(null)
            }}
          >
            Remove
          </button>
        ) : null}
      </div>
    </ToolScreen>
  )
}

function SafeLink({ href, children }: { href?: string; children?: ReactNode }) {
  if (!href || !/^(https?:|mailto:)/i.test(href)) return <span>{children}</span>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}
