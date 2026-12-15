import { useState } from 'react'
import { useLibrary } from '../../lib/library'
import { formatUSD, normalizeLabel, parseMoney } from '../../lib/money'
import { blankComparison, blankComparisonLine, live } from '../../lib/records'
import type { ComparisonLine, PriceCell, PriceLabel, ValueComparison } from '../../lib/types'
import { ToolScreen } from './DossierTool'

const TIERS: { key: 'budget' | 'best_value' | 'premium'; label: string }[] = [
  { key: 'budget', label: 'Budget · Smart Save' },
  { key: 'best_value', label: 'Best-Value' },
  { key: 'premium', label: 'Premium · Luxury/Flagship' },
]

const LABELS: PriceLabel[] = ['advertised', 'estimated', 'confirmed']

export function CompareTool({ onBack }: { onBack: () => void }) {
  const { comparisons, saveComparison, removeComparison, userId } = useLibrary()
  const [editing, setEditing] = useState<ValueComparison | null>(null)
  const saved = live(comparisons).sort((a, b) => b.updated_at.localeCompare(a.updated_at))

  if (!editing) {
    return (
      <ToolScreen kicker="The Atelier" title="Value comparison" onBack={onBack}>
        <button className="btn btn-primary" type="button" onClick={() => setEditing(blankComparison(userId))}>
          New comparison
        </button>
        {saved.length === 0 ? <p className="empty">Nothing saved yet.</p> : null}
        <ul className="record-list">
          {saved.map((row) => (
            <li key={row.id}>
              <button type="button" onClick={() => setEditing(row)}>
                <span>{row.title || 'Untitled comparison'}</span>
              </button>
            </li>
          ))}
        </ul>
      </ToolScreen>
    )
  }

  const draft = editing
  return (
    <ToolScreen kicker="Value comparison" title={draft.title || 'New comparison'} onBack={() => setEditing(null)}>
      <label className="field">
        <span>Comparison</span>
        <input value={draft.title} onChange={(event) => setEditing({ ...draft, title: event.target.value })} />
      </label>
      {draft.rows.map((row) => (
        <article key={row.id} className="card stack">
          <label className="field">
            <span>Item</span>
            <input
              value={row.item}
              onChange={(event) => updateRow(draft, row.id, { ...row, item: event.target.value }, setEditing)}
            />
          </label>
          {TIERS.map((tier) => (
            <PriceFields
              key={tier.key}
              label={tier.label}
              cell={row[tier.key]}
              onChange={(cell) => updateRow(draft, row.id, { ...row, [tier.key]: cell }, setEditing)}
            />
          ))}
          <button
            className="text-btn"
            type="button"
            onClick={() => setEditing({ ...draft, rows: draft.rows.filter((item) => item.id !== row.id) })}
          >
            Remove row
          </button>
        </article>
      ))}
      <button
        className="btn btn-ghost"
        type="button"
        onClick={() => setEditing({ ...draft, rows: [...draft.rows, blankComparisonLine()] })}
      >
        Add row
      </button>
      <TierTotals rows={draft.rows} />
      <div className="button-row">
        <button className="btn btn-primary" type="button" onClick={() => saveComparison(draft)}>
          Save
        </button>
        {comparisons.some((row) => row.id === draft.id) ? (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              const existing = comparisons.find((row) => row.id === draft.id)
              if (existing) removeComparison(existing)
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

function PriceFields({
  label,
  cell,
  onChange,
}: {
  label: string
  cell: PriceCell
  onChange: (cell: PriceCell) => void
}) {
  return (
    <div className="stack tight">
      <span className="kicker">{label}</span>
      <input
        inputMode="decimal"
        placeholder="Price"
        value={cell.amount}
        onChange={(event) => onChange({ ...cell, amount: event.target.value })}
      />
      <div className="segmented" role="group" aria-label={`${label} price label`}>
        {LABELS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={cell.label === item}
            onClick={() => onChange({ ...cell, label: normalizeLabel(item) })}
          >
            {item}
          </button>
        ))}
      </div>
      <details>
        <summary>Date and source</summary>
        <label className="field">
          <span>Date</span>
          <input type="date" value={cell.as_of} onChange={(event) => onChange({ ...cell, as_of: event.target.value })} />
        </label>
        <label className="field">
          <span>Source</span>
          <input value={cell.source} onChange={(event) => onChange({ ...cell, source: event.target.value })} />
        </label>
      </details>
    </div>
  )
}

function TierTotals({ rows }: { rows: ComparisonLine[] }) {
  return (
    <div className="card">
      {TIERS.map((tier) => {
        const total = rows.reduce((sum, row) => sum + (parseMoney(row[tier.key].amount) ?? 0), 0)
        const unlabeled = rows.some((row) => row[tier.key].amount && row[tier.key].label !== 'confirmed')
        return (
          <p key={tier.key}>
            {tier.label}: {formatUSD(total)}
            {unlabeled ? ' · includes advertised or estimated figures' : ''}
          </p>
        )
      })}
    </div>
  )
}

function updateRow(
  draft: ValueComparison,
  id: string,
  row: ComparisonLine,
  setEditing: (next: ValueComparison) => void,
) {
  setEditing({ ...draft, rows: draft.rows.map((item) => (item.id === id ? row : item)) })
}
