import { useEffect, useMemo, useState } from 'react'
import Markdown from 'react-markdown'
import {
  deletePlan,
  fetchPlans,
  MODE_META,
  updatePlan,
  type ConciergeMode,
  type ConciergePlan,
  type PlanCategory,
} from '../lib/concierge'
import { useLibrary } from '../lib/library'

const FILTERS: { value: 'all' | PlanCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'skincare', label: 'Skincare' },
  { value: 'fashion', label: 'Fashion' },
  { value: 'plastic_surgery', label: 'Surgery & Tx' },
  { value: 'research', label: 'Research' },
]

function categoryLabel(cat: PlanCategory): string {
  if (cat === 'general') return 'General'
  return MODE_META[cat as ConciergeMode]?.short ?? cat
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export function Plans({
  refreshTick,
  onOpenInConcierge,
}: {
  refreshTick: number
  onOpenInConcierge: (plan: ConciergePlan) => void
}) {
  const { userId, signedIn } = useLibrary()
  const [plans, setPlans] = useState<ConciergePlan[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | PlanCategory>('all')
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editBody, setEditBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    void fetchPlans(userId, signedIn).then((rows) => {
      if (!alive) return
      setPlans(rows)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [userId, signedIn, refreshTick])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return plans.filter((p) => {
      if (filter !== 'all' && p.category !== filter) return false
      if (!q) return true
      return (
        p.title.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q) ||
        p.response_markdown.toLowerCase().includes(q) ||
        p.custom_notes.toLowerCase().includes(q)
      )
    })
  }, [plans, filter, query])

  function startEdit(plan: ConciergePlan) {
    setEditingId(plan.id)
    setEditTitle(plan.title)
    setEditNotes(plan.custom_notes)
    setEditBody(plan.response_markdown)
    setError(null)
  }

  async function saveEdit(plan: ConciergePlan) {
    setSaving(true)
    setError(null)
    try {
      const updated = await updatePlan(userId, signedIn, plan.id, {
        title: editTitle.trim() || plan.title,
        custom_notes: editNotes,
        response_markdown: editBody,
      })
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? updated : p)))
      setEditingId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update plan.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    setError(null)
    try {
      await deletePlan(userId, signedIn, id)
      setPlans((prev) => prev.filter((p) => p.id !== id))
      setConfirmDeleteId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete plan.')
    }
  }

  return (
    <div className="view plans-view">
      <p className="kicker">Saved AI Library</p>
      <h1>My Plans</h1>
      <p className="lede">
        Your saved skincare routines, Miami fashion edits, surgical consult preps, and open-source research — editable anytime.
      </p>

      <div className="plans-controls">
        <div className="filter-pills" role="tablist" aria-label="Filter plans by category">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              className={filter === f.value ? 'pref-chip active' : 'pref-chip'}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="plans-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your saved plans…"
          aria-label="Search saved plans"
        />
      </div>

      {error ? <p className="form-error">{error}</p> : null}

      {loading ? <p className="empty">Loading your saved plans…</p> : null}

      {!loading && visible.length === 0 ? (
        <section className="card deco stack">
          <h2>No saved plans yet</h2>
          <p className="empty">
            Ask the AI Concierge for a custom skincare routine, fashion look, surgical sizing prep, or research brief, then tap{' '}
            <strong>Save to My Plans</strong>.
          </p>
        </section>
      ) : null}

      <div className="plans-grid">
        {visible.map((plan) => {
          const isEditing = editingId === plan.id
          return (
            <article key={plan.id} className="card deco plan-card">
              <header className="plan-card-head">
                <span className="plan-cat">{categoryLabel(plan.category)}</span>
                <span className="plan-date">{formatDate(plan.updated_at || plan.created_at)}</span>
              </header>

              {isEditing ? (
                <div className="stack">
                  <label className="field">
                    <span>Title</span>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Your custom notes</span>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Add personal reminders, clinic phone numbers, or tweaks…"
                    />
                  </label>
                  <label className="field">
                    <span>Plan content (Markdown)</span>
                    <textarea
                      rows={8}
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                    />
                  </label>
                  <div className="plan-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-compact"
                      disabled={saving}
                      onClick={() => void saveEdit(plan)}
                    >
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-compact"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="plan-title">{plan.title}</h2>
                  {plan.custom_notes ? (
                    <p className="plan-notes">
                      <strong>My notes:</strong> {plan.custom_notes}
                    </p>
                  ) : null}

                  <div className="markdown plan-md">
                    <Markdown
                      components={{
                        a: ({ href, children }) => (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {plan.response_markdown}
                    </Markdown>
                  </div>

                  {plan.citations.length > 0 ? (
                    <div className="citation-links">
                      {plan.citations.slice(0, 6).map((c) => (
                        <a
                          key={c.url}
                          href={c.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="citation-pill"
                        >
                          {c.title ? c.title.slice(0, 34) : c.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
                        </a>
                      ))}
                    </div>
                  ) : null}

                  <div className="plan-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-compact"
                      onClick={() => onOpenInConcierge(plan)}
                    >
                      Customize with AI
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-compact"
                      onClick={() => startEdit(plan)}
                    >
                      Edit
                    </button>
                    {confirmDeleteId === plan.id ? (
                      <button
                        type="button"
                        className="btn btn-danger btn-compact"
                        onClick={() => void handleDelete(plan.id)}
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-compact"
                        onClick={() => setConfirmDeleteId(plan.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
