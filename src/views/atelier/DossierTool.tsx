import { useState, type ReactNode } from 'react'
import { dossierPoints } from '../../content/reference'
import { useGuide } from '../../content/useGuide'
import { useLibrary } from '../../lib/library'
import { blankDossier, live } from '../../lib/records'
import type { Dossier } from '../../lib/types'

export function DossierTool({ onBack }: { onBack: () => void }) {
  const { dossiers, saveDossier, removeDossier, userId } = useLibrary()
  const { guide } = useGuide()
  const [editing, setEditing] = useState<Dossier | null>(null)
  const points = guide ? dossierPoints(guide.master) : []
  const saved = live(dossiers).sort((a, b) => b.updated_at.localeCompare(a.updated_at))

  if (!editing) {
    return (
      <ToolScreen kicker="The Atelier" title="Procedure dossier" onBack={onBack}>
        <button className="btn btn-primary" type="button" onClick={() => setEditing(blankDossier(userId))}>
          New dossier
        </button>
        {saved.length === 0 ? <p className="empty">Nothing saved yet.</p> : null}
        <ul className="record-list">
          {saved.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setEditing(row)}>
                <span>{row.title || 'Untitled dossier'}</span>
              </button>
            </li>
          ))}
        </ul>
      </ToolScreen>
    )
  }

  const draft = editing
  return (
    <ToolScreen kicker="Procedure dossier" title={draft.title || 'New dossier'} onBack={() => setEditing(null)}>
      <label className="field">
        <span>Procedure</span>
        <input
          value={draft.title}
          onChange={(event) => setEditing({ ...draft, title: event.target.value })}
        />
      </label>
      {points.map((point, index) => (
        <fieldset key={point} className="point">
          <legend>{point}</legend>
          <label className="check">
            <input
              type="checkbox"
              checked={draft.entries[index]?.done ?? false}
              onChange={(event) => {
                const entries = draft.entries.map((entry, entryIndex) =>
                  entryIndex === index ? { ...entry, done: event.target.checked } : entry,
                )
                setEditing({ ...draft, entries })
              }}
            />
            <span>Addressed</span>
          </label>
          <textarea
            rows={4}
            value={draft.entries[index]?.note ?? ''}
            onChange={(event) => {
              const entries = draft.entries.map((entry, entryIndex) =>
                entryIndex === index ? { ...entry, note: event.target.value } : entry,
              )
              setEditing({ ...draft, entries })
            }}
          />
        </fieldset>
      ))}
      {!guide ? <p className="empty">Opening the eight points…</p> : null}
      <div className="button-row">
        <button className="btn btn-primary" type="button" onClick={() => saveDossier(draft)}>
          Save
        </button>
        {dossiers.some((row) => row.id === draft.id) ? (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              const existing = dossiers.find((row) => row.id === draft.id)
              if (existing) removeDossier(existing)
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

export function ToolScreen({
  kicker,
  title,
  onBack,
  children,
}: {
  kicker: string
  title: string
  onBack: () => void
  children: ReactNode
}) {
  return (
    <div className="view">
      <button className="back" type="button" onClick={onBack}>
        Back
      </button>
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <div className="stack">{children}</div>
    </div>
  )
}
