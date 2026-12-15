import { useMemo, useState } from 'react'
import { displayBody, parseCondensed, parseMaster, type GuideDoc } from '../content/parseGuide'
import { splitIntro } from '../content/reference'
import { useGuide } from '../content/useGuide'
import { Highlight } from '../components/ui'

export function Guide() {
  const { guide, error } = useGuide()
  const [edition, setEdition] = useState<'master' | 'condensed'>('master')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})

  const doc = useMemo(() => {
    if (!guide) return null
    return edition === 'master' ? parseMaster(guide.master) : parseCondensed(guide.condensed)
  }, [edition, guide])

  const needle = query.trim().toLowerCase()
  const sections = doc?.sections.filter((section) => {
    if (!needle) return true
    return `${section.heading}\n${section.body}`.toLowerCase().includes(needle)
  })

  return (
    <div className="view">
      <p className="kicker">The Edit</p>
      <h1>Instructions</h1>
      <p className="lede">The v2.1 operating guide, as written.</p>
      <div className="mode-switch" role="group" aria-label="Edition">
        <button type="button" aria-pressed={edition === 'master'} onClick={() => setEdition('master')}>
          Full guide
        </button>
        <button type="button" aria-pressed={edition === 'condensed'} onClick={() => setEdition('condensed')}>
          Condensed
        </button>
      </div>
      <label className="field">
        <span>Search</span>
        <input
          type="search"
          value={query}
          placeholder="Search the instructions"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      {!doc ? <p className="empty">Opening the edit…</p> : null}
      {doc ? (
        <>
          <Intro doc={doc} query={query} edition={edition} />
          <details className="toc">
            <summary>Contents</summary>
            <ul>
              {(sections ?? []).map((section) => (
                <li key={section.id}>
                  <a href={`#section-${edition}-${section.id}`}>{section.heading}</a>
                </li>
              ))}
            </ul>
          </details>
          {needle && sections?.length === 0 ? <p className="empty">No section matches that search.</p> : null}
          <div className="sections">
            {sections?.map((section) => {
              const expanded = needle ? true : Boolean(open[`${edition}-${section.id}`])
              return (
                <section key={section.id} id={`section-${edition}-${section.id}`} className="guide-section">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() =>
                      setOpen((current) => ({
                        ...current,
                        [`${edition}-${section.id}`]: !current[`${edition}-${section.id}`],
                      }))
                    }
                  >
                    <span>{section.heading}</span>
                    <span aria-hidden="true">{expanded ? '–' : '+'}</span>
                  </button>
                  {expanded ? (
                    <div className="verbatim">
                      <Highlight text={displayBody(section.body)} query={query} />
                    </div>
                  ) : null}
                </section>
              )
            })}
          </div>
        </>
      ) : null}
    </div>
  )
}

function Intro({ doc, query, edition }: { doc: GuideDoc; query: string; edition: 'master' | 'condensed' }) {
  if (edition === 'condensed') {
    return (
      <div className="verbatim intro-block">
        <Highlight text={doc.intro.trim()} query={query} />
      </div>
    )
  }
  const parts = splitIntro(doc.intro)
  const tocAt = parts.header.indexOf('TABLE OF CONTENTS')
  const header = (tocAt >= 0 ? parts.header.slice(0, tocAt) : parts.header).trim()
  return (
    <div className="stack">
      <div className="verbatim intro-block">
        <Highlight text={header} query={query} />
      </div>
      {parts.quick ? (
        <details className="card">
          <summary>Quick reference</summary>
          <div className="verbatim">
            <Highlight text={parts.quick.trim()} query={query} />
          </div>
        </details>
      ) : null}
    </div>
  )
}
