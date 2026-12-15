import { useState } from 'react'
import { requireLine } from '../../content/reference'
import { useGuide } from '../../content/useGuide'
import { useLibrary } from '../../lib/library'
import { BUDGET_FIELDS, clampContingency, formatUSD, tripMath } from '../../lib/money'
import { blankBudget, live } from '../../lib/records'
import type { TripBudget } from '../../lib/types'
import { ToolScreen } from './DossierTool'

export function BudgetTool({ onBack }: { onBack: () => void }) {
  const { budgets, saveBudget, removeBudget, userId } = useLibrary()
  const { guide } = useGuide()
  const [editing, setEditing] = useState<TripBudget | null>(null)
  const saved = live(budgets).sort((a, b) => b.updated_at.localeCompare(a.updated_at))

  if (!editing) {
    return (
      <ToolScreen kicker="The Atelier" title="Trip budget" onBack={onBack}>
        <button className="btn btn-primary" type="button" onClick={() => setEditing(blankBudget(userId))}>
          New budget
        </button>
        {saved.length === 0 ? <p className="empty">Nothing saved yet.</p> : null}
        <ul className="record-list">
          {saved.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setEditing(row)}>
                <span>{row.title || 'Untitled trip'}</span>
                <small>{formatUSD(tripMath(row).total)}</small>
              </button>
            </li>
          ))}
        </ul>
      </ToolScreen>
    )
  }

  const draft = editing
  const math = tripMath(draft)
  return (
    <ToolScreen kicker="Trip budget" title={draft.title || 'New budget'} onBack={() => setEditing(null)}>
      {guide ? <p className="verbatim">{requireLine(guide.master, 'Total Trip Cost =')}</p> : null}
      <label className="field">
        <span>Trip</span>
        <input value={draft.title} onChange={(event) => setEditing({ ...draft, title: event.target.value })} />
      </label>
      {BUDGET_FIELDS.map(([key, label]) => (
        <label className="field" key={key}>
          <span>{label}</span>
          <input
            name={key}
            inputMode="decimal"
            value={draft[key] === 0 ? '' : String(draft[key])}
            onChange={(event) => setEditing({ ...draft, [key]: readAmount(event.target.value) })}
          />
        </label>
      ))}
      <label className="field">
        <span>Contingency reserve ({draft.contingency_pct}%)</span>
        <input
          type="range"
          min={15}
          max={25}
          step={1}
          value={draft.contingency_pct}
          onChange={(event) => setEditing({ ...draft, contingency_pct: clampContingency(Number(event.target.value)) })}
        />
      </label>
      <div className="card total-card">
        <p>Subtotal {formatUSD(math.subtotal)}</p>
        <p>
          Contingency {formatUSD(math.contingency)}
        </p>
        <p className="kicker">Total trip cost</p>
        <p className="total-figure" data-total={math.total}>
          {formatUSD(math.total)}
        </p>
      </div>
      {guide ? (
        <p className="verbatim">{requireLine(guide.master, 'Also account for accommodations')}</p>
      ) : null}
      {guide ? <p className="verbatim">{requireLine(guide.master, 'Prioritize safety over advertised savings.')}</p> : null}
      <div className="button-row">
        <button className="btn btn-primary" type="button" onClick={() => saveBudget(draft)}>
          Save
        </button>
        {budgets.some((row) => row.id === draft.id) ? (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              const existing = budgets.find((row) => row.id === draft.id)
              if (existing) removeBudget(existing)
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

function readAmount(value: string): number {
  const cleaned = value.replace(/[^0-9.]/g, '')
  if (!cleaned) return 0
  const amount = Number(cleaned)
  return Number.isFinite(amount) ? amount : 0
}
