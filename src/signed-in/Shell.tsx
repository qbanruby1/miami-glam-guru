import { useEffect, useState } from 'react'
import { Monogram } from '../components/Monogram'
import { Disclaimer, SyncNote } from '../components/ui'
import { useLibrary } from '../lib/library'
import { supabase } from '../lib/supabase'
import { Academy } from '../views/Academy'
import { Atelier } from '../views/Atelier'
import { Guide } from '../views/Guide'
import { Home } from '../views/Home'
import { applyTheme, currentTheme, NAV, readRoute, writeRoute, type Route, type Tool, type View } from './nav'

export function Shell({ email }: { email: string | null }) {
  const [route, setRoute] = useState<Route>(() => readRoute())
  const [theme, setTheme] = useState<'light' | 'dark'>(() => currentTheme())
  const { phase, syncError } = useLibrary()

  useEffect(() => {
    const onPop = () => setRoute(readRoute())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      if (!target.matches('input, textarea, select')) return
      window.setTimeout(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180)
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [])

  function go(view: View, tool: Tool | null = null) {
    writeRoute(view, tool)
    setRoute({ view, tool: view === 'atelier' ? tool : null })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app-shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="topbar">
        <Monogram size={46} />
        <div>
          <p className="wordmark small">Miami Glam Guru</p>
          <SyncNote phase={phase} error={syncError} />
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              const next = theme === 'dark' ? 'light' : 'dark'
              applyTheme(next)
              setTheme(next)
            }}
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              void supabase.auth.signOut()
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <main id="content">
        {route.view === 'concierge' ? <Home email={email} go={go} /> : null}
        {route.view === 'edit' ? <Guide /> : null}
        {route.view === 'atelier' ? <Atelier tool={route.tool} openTool={(tool) => go('atelier', tool)} back={() => go('atelier', null)} /> : null}
        {route.view === 'academy' ? <Academy /> : null}
      </main>
      <Disclaimer />
      <nav className="bottom-nav" aria-label="Primary">
        {NAV.map((item) => (
          <button
            key={item.view}
            type="button"
            aria-current={route.view === item.view ? 'page' : undefined}
            onClick={() => go(item.view)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
