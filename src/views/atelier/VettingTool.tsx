import { useState } from 'react'
import { requireLine } from '../../content/reference'
import { useGuide } from '../../content/useGuide'
import { useLibrary } from '../../lib/library'
import { blankVetting, live } from '../../lib/records'
import type { DisciplinaryStatus, Vetting } from '../../lib/types'
import { LOOKUPS, VETTING_CHECKS, type VettingCheckKey } from '../../lib/vettingCopy'
import { ToolScreen } from './DossierTool'

const STATUS: { value: DisciplinaryStatus; label: string }[] = [
  { value: '', label: 'Not reviewed yet' },
  { value: 'missing', label: 'Records missing — not the same as a clean record' },
  { value: 'none_shown', label: 'Reviewed. No disciplinary action shown in the record I checked' },
  { value: 'action_found', label: 'Disciplinary history found' },
]

export function VettingTool({ onBack }: { onBack: () => void }) {
  const { vettings, saveVetting, removeVetting, userId } = useLibrary()
  const { guide } = useGuide()
  const [editing, setEditing] = useState<Vetting | null>(null)
  const saved = live(vettings).sort((a, b) => b.updated_at.localeCompare(a.updated_at))

  if (!editing) {
    return (
      <ToolScreen kicker="The Atelier" title="Provider vetting" onBack={onBack}>
        <button className="btn btn-primary" type="button" onClick={() => setEditing(blankVetting(userId))}>
          New provider
        </button>
        {saved.length === 0 ? <p className="empty">Nothing saved yet.</p> : null}
        <ul className="record-list">
          {saved.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setEditing(row)}>
                <span>{row.provider_name || 'Untitled provider'}</span>
              </button>
            </li>
          ))}
        </ul>
      </ToolScreen>
    )
  }

  const draft = editing
  return (
    <ToolScreen kicker="Provider vetting" title={draft.provider_name || 'New provider'} onBack={() => setEditing(null)}>
      {guide ? <p className="verbatim">{requireLine(guide.master, 'Verify active medical license')}</p> : null}
      <p className="verbatim warning">
        {guide ? requireLine(guide.master, 'Treat social media') : 'Social media photos are not evidence.'}
      </p>
      <div className="link-row">
        {LOOKUPS.map((link) => (
          <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
            {link.label}
          </a>
        ))}
      </div>
      <label className="field">
        <span>Provider</span>
        <input
          value={draft.provider_name}
          onChange={(event) => setEditing({ ...draft, provider_name: event.target.value })}
        />
      </label>
      {VETTING_CHECKS.map((check) => (
        <label key={check.key} className="check">
          <input
            type="checkbox"
            checked={draft[check.key]}
            onChange={(event) => setCheck(draft, check.key, event.target.checked, setEditing)}
          />
          <span>{check.label}</span>
        </label>
      ))}
      <label className="field">
        <span>Distinguish missing records from clean records or negative findings</span>
        <select
          value={draft.disciplinary_status}
          onChange={(event) => {
            const disciplinary_status = event.target.value as DisciplinaryStatus
            setEditing({
              ...draft,
              disciplinary_status,
              disciplinary_reviewed: disciplinary_status !== '' || draft.disciplinary_reviewed,
            })
          }}
        >
          {STATUS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea
          rows={5}
          value={draft.notes}
          onChange={(event) => setEditing({ ...draft, notes: event.target.value })}
        />
      </label>
      {guide ? <p className="verbatim">{requireLine(guide.master, 'Never guarantee that a provider is safe.')}</p> : null}
      <div className="button-row">
        <button className="btn btn-primary" type="button" onClick={() => saveVetting(draft)}>
          Save
        </button>
        {vettings.some((row) => row.id === draft.id) ? (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              const existing = vettings.find((row) => row.id === draft.id)
              if (existing) removeVetting(existing)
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

function setCheck(
  draft: Vetting,
  key: VettingCheckKey,
  checked: boolean,
  setEditing: (row: Vetting) => void,
) {
  setEditing({ ...draft, [key]: checked })
}
