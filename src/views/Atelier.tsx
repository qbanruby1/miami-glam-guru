import { BudgetTool } from './atelier/BudgetTool'
import { CompareTool } from './atelier/CompareTool'
import { DossierTool } from './atelier/DossierTool'
import { EvidenceTool } from './atelier/EvidenceTool'
import { NotesTool } from './atelier/NotesTool'
import { VettingTool } from './atelier/VettingTool'
import type { Tool } from '../signed-in/nav'

const TOOLS: { id: Tool; kicker: string; title: string; lede: string }[] = [
  { id: 'dossier', kicker: '01', title: 'Procedure dossier', lede: 'Eight points for a treatment or procedure.' },
  {
    id: 'vetting',
    kicker: '02',
    title: 'Provider vetting',
    lede: 'License, board certification, accreditation, and disciplinary records.',
  },
  { id: 'budget', kicker: '03', title: 'Trip budget', lede: 'All-in cost, with a 15–25% contingency reserve.' },
  {
    id: 'compare',
    kicker: '04',
    title: 'Value comparison',
    lede: 'Budget, Best-Value, and Premium. Label every price.',
  },
  { id: 'evidence', kicker: '05', title: 'Evidence grades', lede: 'A through F, with the written definitions.' },
  { id: 'notes', kicker: '06', title: 'Private notes', lede: 'Notes saved to this library.' },
]

export function Atelier({
  tool,
  openTool,
  back,
}: {
  tool: Tool | null
  openTool: (tool: Tool) => void
  back: () => void
}) {
  if (tool === 'dossier') return <DossierTool onBack={back} />
  if (tool === 'vetting') return <VettingTool onBack={back} />
  if (tool === 'budget') return <BudgetTool onBack={back} />
  if (tool === 'compare') return <CompareTool onBack={back} />
  if (tool === 'evidence') return <EvidenceTool onBack={back} />
  if (tool === 'notes') return <NotesTool onBack={back} />

  return (
    <div className="view">
      <p className="kicker">The Atelier</p>
      <h1>Tools</h1>
      <p className="lede">Private working papers. Saved on this phone, and synced when you are online.</p>
      <div className="tool-list">
        {TOOLS.map((item) => (
          <button key={item.id} type="button" onClick={() => openTool(item.id)}>
            <span className="kicker">{item.kicker}</span>
            <strong>{item.title}</strong>
            <span>{item.lede}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
