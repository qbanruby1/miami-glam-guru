export type View = 'concierge' | 'edit' | 'atelier' | 'academy'
export type Tool = 'dossier' | 'vetting' | 'budget' | 'compare' | 'evidence' | 'notes'

const TOOLS: Tool[] = ['dossier', 'vetting', 'budget', 'compare', 'evidence', 'notes']

export type Route = { view: View; tool: Tool | null }

export function readRoute(): Route {
  const params = new URLSearchParams(window.location.search)
  const viewParam = params.get('view')
  const view: View =
    viewParam === 'edit' || viewParam === 'atelier' || viewParam === 'academy' ? viewParam : 'concierge'
  const toolParam = params.get('tool')
  const tool = TOOLS.includes(toolParam as Tool) ? (toolParam as Tool) : null
  return { view, tool: view === 'atelier' ? tool : null }
}

export function writeRoute(view: View, tool: Tool | null) {
  const url = new URL(window.location.href)
  if (view === 'concierge') url.searchParams.delete('view')
  else url.searchParams.set('view', view)
  if (view === 'atelier' && tool) url.searchParams.set('tool', tool)
  else url.searchParams.delete('tool')
  window.history.pushState({}, '', url)
}

export const NAV: { view: View; label: string }[] = [
  { view: 'concierge', label: 'Concierge' },
  { view: 'edit', label: 'The Edit' },
  { view: 'atelier', label: 'Atelier' },
  { view: 'academy', label: 'Academy' },
]

export function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.dataset.theme = theme
  localStorage.setItem('mgg.theme', theme)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#071421' : '#f6f3ee')
}

export function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}
