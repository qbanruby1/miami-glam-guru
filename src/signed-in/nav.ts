export type View = 'concierge' | 'scan' | 'plans' | 'academy'

export type Route = { view: View }

export function readRoute(): Route {
  const params = new URLSearchParams(window.location.search)
  const viewParam = params.get('view')
  const view: View =
    viewParam === 'plans' || viewParam === 'academy' || viewParam === 'scan' ? viewParam : 'concierge'
  return { view }
}

export function writeRoute(view: View) {
  const url = new URL(window.location.href)
  if (view === 'concierge') url.searchParams.delete('view')
  else url.searchParams.set('view', view)
  url.searchParams.delete('tool')
  window.history.pushState({}, '', url)
}

export const NAV: { view: View; label: string }[] = [
  { view: 'concierge', label: 'Concierge' },
  { view: 'scan', label: 'Photo Scan' },
  { view: 'plans', label: 'My Plans' },
  { view: 'academy', label: 'Academy' },
]

export function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.dataset.theme = theme
  localStorage.setItem('mgg.theme', theme)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#06202a' : '#fffaf3')
}

export function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}
