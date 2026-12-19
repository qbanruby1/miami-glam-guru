import { useEffect, useState } from 'react'
import { Monogram } from '../components/Monogram'
import { useGuide } from '../content/useGuide'
import { grades, priceLines, regulatoryLines, requireLine } from '../content/reference'
import { editorialDate, greeting } from '../lib/greeting'
import { useLibrary } from '../lib/library'
import type { Tool, View } from '../signed-in/nav'

type BeforeInstallPrompt = Event & {
  prompt: () => Promise<void>
}

export function Home({
  email,
  go,
}: {
  email: string | null
  go: (view: View, tool?: Tool | null) => void
}) {
  const { guide, error } = useGuide()
  const { phase } = useLibrary()
  const date = editorialDate()
  const [install, setInstall] = useState<BeforeInstallPrompt | null>(null)

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setInstall(event as BeforeInstallPrompt)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  const master = guide?.master
  const gradeLines = master ? grades(master) : []
  const rules = master ? regulatoryLines(master) : []
  const prices = master ? priceLines(master) : []

  return (
    <div className="view">
      <div className="home-hero">
        <Monogram size={220} hero />
        <p className="kicker">{date.weekday}</p>
      </div>
      <h1>
        {greeting()},
        <br />
        Emi
      </h1>
      <p className="date-line">{date.rest}</p>
      {email ? <p className="account">{email}</p> : null}
      <div className="deco-rule" />
      <p className="tagline left">
        <span>Beauty with intelligence.</span>
        <span>Glamour with confidence.</span>
        <span>Luxury with strategy.</span>
        <span>Wellness with purpose.</span>
      </p>
      <section className="stack">
        <h2 className="kicker">Concierge</h2>
        <div className="action-grid">
          <button type="button" onClick={() => go('atelier', 'dossier')}>
            <span>01</span>Procedure dossier
          </button>
          <button type="button" onClick={() => go('atelier', 'vetting')}>
            <span>02</span>Provider vetting
          </button>
          <button type="button" onClick={() => go('atelier', 'budget')}>
            <span>03</span>Trip budget
          </button>
          <button type="button" onClick={() => go('edit')}>
            <span>04</span>The Edit
          </button>
        </div>
        {install && phase !== 'local' ? (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              void install.prompt()
              setInstall(null)
            }}
          >
            Add to Home Screen
          </button>
        ) : null}
      </section>
      <section className="card deco stack">
        <h2>Quick reference</h2>
        {error ? <p className="form-error">{error}</p> : null}
        {!master ? <p className="empty">Opening your reference…</p> : null}
        {master ? (
          <>
            <p className="verbatim">{requireLine(master, 'Priority:')}</p>
            <h3>Evidence grades</h3>
            <ul className="plain">
              {gradeLines.map((grade) => (
                <li key={grade.grade}>{grade.line}</li>
              ))}
            </ul>
            <h3>Regulatory status</h3>
            <p className="verbatim">{requireLine(master, '- Regulatory status:').replace(/^- /, '')}</p>
            <ul className="plain">
              {rules.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <h3>Price labels</h3>
            <ul className="plain">
              {prices.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  )
}
