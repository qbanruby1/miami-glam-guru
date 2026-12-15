import { useState } from 'react'
import { grades } from '../../content/reference'
import { useGuide } from '../../content/useGuide'
import { ToolScreen } from './DossierTool'

export function EvidenceTool({ onBack }: { onBack: () => void }) {
  const { guide, error } = useGuide()
  const items = guide ? grades(guide.master) : []
  const [selected, setSelected] = useState('A')
  const current = items.find((item) => item.grade === selected) ?? items[0]

  return (
    <ToolScreen kicker="The Atelier" title="Evidence grades" onBack={onBack}>
      {error ? <p className="form-error">{error}</p> : null}
      {!guide ? <p className="empty">Opening the definitions…</p> : null}
      <div className="grade-grid">
        {items.map((item) => (
          <button
            key={item.grade}
            type="button"
            aria-pressed={current?.grade === item.grade}
            onClick={() => setSelected(item.grade)}
          >
            <span className="grade-letter">{item.grade}</span>
            <span>{item.name}</span>
          </button>
        ))}
      </div>
      {current ? <blockquote className="verbatim card">{current.line}</blockquote> : null}
    </ToolScreen>
  )
}
