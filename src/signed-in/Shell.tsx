import { useEffect, useState } from 'react'
import { Monogram } from '../components/Monogram'
import { Disclaimer, SyncNote } from '../components/ui'
import type { ConciergePlan } from '../lib/concierge'
import { useLibrary } from '../lib/library'
import { supabase } from '../lib/supabase'
import { Academy } from '../views/Academy'
import { Concierge } from '../views/Concierge'
import { PhotoScan } from '../views/PhotoScan'
import { Plans } from '../views/Plans'
import { applyTheme, currentTheme, NAV, readRoute, writeRoute, type Route, type View } from './nav'

export function Shell({ email: _email }: { email: string | null }) {
  const [route, setRoute] = useState<Route>(() => readRoute())
  const [theme, setTheme] = useState<'light' | 'dark'>(() => currentTheme())
  const [seedPlan, setSeedPlan] = useState<ConciergePlan | null>(null)
  const [plansTick, setPlansTick] = useState(0)
  const { phase, syncError } = useLibrary()

  useEffect(() => {
    const onPop = () => setRoute(readRoute())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  function go(view: View) {
    writeRoute(view)
    setRoute({ view })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app-shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="topbar">
        <Monogram size={52} />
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
        {route.view === 'concierge' ? (
          <Concierge
            seedPlan={seedPlan}
            onClearSeed={() => setSeedPlan(null)}
            onPlanSaved={() => setPlansTick((n) => n + 1)}
          />
        ) : null}
        {route.view === 'scan' ? (
          <PhotoScan onPlanSaved={() => setPlansTick((n) => n + 1)} onOpenPlans={() => go('plans')} />
        ) : null}
        {route.view === 'plans' ? (
          <Plans
            refreshTick={plansTick}
            onOpenInConcierge={(plan) => {
              setSeedPlan(plan)
              go('concierge')
            }}
          />
        ) : null}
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
