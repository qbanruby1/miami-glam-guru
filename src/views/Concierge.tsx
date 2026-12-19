import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import Markdown from 'react-markdown'
import { Monogram } from '../components/Monogram'
import {
  askConcierge,
  createPlan,
  MODE_META,
  resizeImageToDataUrl,
  type ChatTurn,
  type ConciergeMode,
  type ConciergePlan,
} from '../lib/concierge'
import { editorialDate, greeting } from '../lib/greeting'
import { useLibrary } from '../lib/library'

const MODES: ConciergeMode[] = ['skincare', 'fashion', 'plastic_surgery', 'research']

const REFINE_CHIPS = [
  'Make it more budget-friendly',
  'Upgrade to a Miami luxury Premium tier',
  'Translate & refine en Español',
  'Add direct links & current advertised prices',
  'Give me a shorter, bullet-only cheat sheet',
]

type TierFocus = 'all' | 'budget' | 'best_value' | 'premium'
type LangPref = 'en' | 'es'

type CustomPrefs = {
  tier: TierFocus
  lang: LangPref
  notes: string
}

const PREFS_KEY = 'mgg.concierge.prefs.v1'

function loadPrefs(): CustomPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return { tier: 'all', lang: 'en', notes: '' }
    const parsed = JSON.parse(raw) as Partial<CustomPrefs>
    return {
      tier:
        parsed.tier === 'budget' || parsed.tier === 'best_value' || parsed.tier === 'premium'
          ? parsed.tier
          : 'all',
      lang: parsed.lang === 'es' ? 'es' : 'en',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
    }
  } catch {
    return { tier: 'all', lang: 'en', notes: '' }
  }
}

function buildCustomContext(prefs: CustomPrefs): string {
  const parts: string[] = []
  if (prefs.tier !== 'all') {
    const map: Record<Exclude<TierFocus, 'all'>, string> = {
      budget: 'Emphasize Budget-tier high-efficacy options first (still benchmarked against Best-Value/Premium).',
      best_value: 'Emphasize Best-Value clinical/luxury sweet-spot options first.',
      premium: 'Emphasize Miami luxury Premium-tier options (benchmarked against clinical/functional equivalents).',
    }
    parts.push(map[prefs.tier])
  }
  if (prefs.lang === 'es') {
    parts.push('Respond in polished, warm Spanish (Español).')
  }
  if (prefs.notes.trim()) {
    parts.push(`Profile / constraints: ${prefs.notes.trim()}`)
  }
  return parts.join(' ')
}

function deriveTitle(prompt: string, mode: ConciergeMode): string {
  const clean = prompt.replace(/\s+/g, ' ').trim()
  if (!clean) return `${MODE_META[mode].label} Plan`
  return clean.length > 64 ? `${clean.slice(0, 61)}…` : clean
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function Concierge({
  seedPlan,
  onClearSeed,
  onPlanSaved,
}: {
  seedPlan: ConciergePlan | null
  onClearSeed: () => void
  onPlanSaved: () => void
}) {
  const { userId, signedIn } = useLibrary()
  const date = editorialDate()
  const [mode, setMode] = useState<ConciergeMode>('skincare')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [input, setInput] = useState('')
  const [photos, setPhotos] = useState<string[]>([])
  const [photoBusy, setPhotoBusy] = useState(false)
  const [useWebSearch, setUseWebSearch] = useState(true)
  const [showPrefs, setShowPrefs] = useState(false)
  const [prefs, setPrefs] = useState<CustomPrefs>(() => loadPrefs())
  const [sending, setSending] = useState(false)
  const [errorBanner, setErrorBanner] = useState<{ code: string; message: string; setupUrl?: string } | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // Ignore
    }
  }, [prefs])

  useEffect(() => {
    if (!seedPlan) return
    const nextMode: ConciergeMode =
      seedPlan.category === 'skincare' ||
      seedPlan.category === 'fashion' ||
      seedPlan.category === 'plastic_surgery' ||
      seedPlan.category === 'research'
        ? seedPlan.category
        : 'skincare'
    setMode(nextMode)
    setTurns([
      {
        id: crypto.randomUUID(),
        role: 'user',
        content: seedPlan.prompt || `Loaded saved plan: ${seedPlan.title}`,
      },
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: seedPlan.response_markdown,
        citations: seedPlan.citations,
        savedPlanId: seedPlan.id,
      },
    ])
    setErrorBanner(null)
    onClearSeed()
  }, [seedPlan, onClearSeed])

  useEffect(() => {
    if (turns.length > 0) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [turns.length, sending])

  const meta = MODE_META[mode]

  async function handlePhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return
    setPhotoBusy(true)
    setErrorBanner(null)
    try {
      const remaining = Math.max(0, 3 - photos.length)
      const picked = files.slice(0, remaining)
      const converted: string[] = []
      for (const file of picked) {
        const dataUrl = await resizeImageToDataUrl(file)
        converted.push(dataUrl)
      }
      setPhotos((prev) => [...prev, ...converted].slice(0, 3))
    } catch (err) {
      setErrorBanner({
        code: 'PHOTO_ERROR',
        message: err instanceof Error ? err.message : 'Could not process photo.',
      })
    } finally {
      setPhotoBusy(false)
    }
  }

  async function sendPrompt(overrideText?: string) {
    const text = (overrideText ?? input).trim()
    if (sending) return
    if (!text && photos.length === 0) return

    const userContent =
      text || `Analyze my attached photo(s) for ${MODE_META[mode].label} and build a customized plan.`
    const attached = [...photos]

    const userTurn: ChatTurn = {
      id: crypto.randomUUID(),
      role: 'user',
      content: userContent,
      images: attached.length > 0 ? attached : undefined,
    }

    const nextTurns = [...turns, userTurn]
    setTurns(nextTurns)
    if (!overrideText) setInput('')
    setPhotos([])
    setErrorBanner(null)
    setSending(true)

    try {
      const historyForApi = nextTurns.map((t) => ({ role: t.role, content: t.content }))
      const result = await askConcierge({
        mode,
        messages: historyForApi,
        images: attached.length > 0 ? attached : undefined,
        useWebSearch,
        customContext: buildCustomContext(prefs),
      })

      if (!result.ok) {
        setErrorBanner({
          code: result.code,
          message: result.message,
          setupUrl: result.setupUrl,
        })
      } else {
        const assistantTurn: ChatTurn = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: result.reply,
          citations: result.citations,
          model: result.model,
        }
        setTurns((prev) => [...prev, assistantTurn])
      }
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void sendPrompt()
  }

  async function handleSaveTurn(turn: ChatTurn, index: number) {
    if (savingId || turn.savedPlanId) return
    setSavingId(turn.id)
    setErrorBanner(null)
    try {
      const precedingUser = [...turns.slice(0, index)].reverse().find((t) => t.role === 'user')
      const promptText = precedingUser?.content ?? ''
      const saved = await createPlan(userId, signedIn, {
        category: mode,
        title: deriveTitle(promptText, mode),
        prompt: promptText,
        response_markdown: turn.content,
        citations: turn.citations ?? [],
      })
      setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, savedPlanId: saved.id } : t)))
      onPlanSaved()
    } catch (err) {
      setErrorBanner({
        code: 'SAVE_ERROR',
        message: err instanceof Error ? err.message : 'Could not save plan.',
      })
    } finally {
      setSavingId(null)
    }
  }

  function resetChat() {
    setTurns([])
    setPhotos([])
    setInput('')
    setErrorBanner(null)
  }

  return (
    <div className="view concierge-view">
      {/* Compact Pop Art Deco Concierge Header */}
      <section className="concierge-header">
        <Monogram size={96} hero />
        <div className="concierge-header-copy">
          <p className="kicker">
            {date.weekday} · {date.rest}
          </p>
          <h1 className="concierge-title">{greeting()}, Emi</h1>
          <p className="concierge-sub">
            Live AI Concierge · Vision + Open-Source Web Search
          </p>
        </div>
        {turns.length > 0 ? (
          <button type="button" className="btn btn-ghost btn-compact" onClick={resetChat}>
            New Chat
          </button>
        ) : null}
      </section>

      {/* 4 Bold One-Tap Mode Pills */}
      <section className="mode-strip" aria-label="Concierge modes">
        {MODES.map((m) => {
          const item = MODE_META[m]
          const active = mode === m
          return (
            <button
              key={m}
              type="button"
              className={active ? 'mode-pill active' : 'mode-pill'}
              aria-pressed={active}
              onClick={() => setMode(m)}
            >
              <span className="mode-badge">{item.badge}</span>
              <span className="mode-label">{item.label}</span>
            </button>
          )
        })}
      </section>

      {/* Setup / Error Banner */}
      {errorBanner ? (
        <section className="card setup-banner" role="alert">
          {errorBanner.code === 'XAI_API_KEY_MISSING' ? (
            <>
              <p className="kicker">One Quick Step to Activate Live AI</p>
              <h3>Connect Your xAI Grok API Key</h3>
              <p>{errorBanner.message}</p>
              <ol className="setup-steps">
                <li>
                  Create a key at{' '}
                  <a href="https://console.x.ai" target="_blank" rel="noopener noreferrer">
                    console.x.ai
                  </a>
                </li>
                <li>
                  Add secret <code>XAI_API_KEY</code> in{' '}
                  <a
                    href={
                      errorBanner.setupUrl ||
                      'https://supabase.com/dashboard/project/jdzrxfstmdswbfcvwsco/settings/functions'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Supabase Edge Function Secrets
                  </a>
                </li>
              </ol>
              <button type="button" className="btn btn-ghost btn-compact" onClick={() => setErrorBanner(null)}>
                Dismiss
              </button>
            </>
          ) : (
            <>
              <p className="form-error">{errorBanner.message}</p>
              <button type="button" className="btn btn-ghost btn-compact" onClick={() => setErrorBanner(null)}>
                Dismiss
              </button>
            </>
          )}
        </section>
      ) : null}

      {/* Starter Prompt Chips (shown when chat is empty) */}
      {turns.length === 0 ? (
        <section className="card deco starter-panel">
          <div className="starter-head">
            <p className="kicker">{meta.label}</p>
            <p className="starter-hint">{meta.photoHint}</p>
          </div>
          <div className="starter-chips">
            {meta.starters.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="starter-chip"
                onClick={() => setInput(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Live Conversation Thread */}
      {turns.length > 0 ? (
        <section className="chat-thread" aria-live="polite">
          {turns.map((turn, idx) => {
            const isLastAssistant =
              turn.role === 'assistant' && idx === turns.length - 1 && !sending
            return (
              <article
                key={turn.id}
                className={turn.role === 'user' ? 'chat-bubble user' : 'chat-bubble assistant'}
              >
                <header className="chat-bubble-head">
                  <span className="chat-role">
                    {turn.role === 'user' ? 'You' : 'Miami Glam Guru AI'}
                  </span>
                  {turn.model ? <span className="chat-model">{turn.model}</span> : null}
                </header>

                {turn.images && turn.images.length > 0 ? (
                  <div className="chat-thumbs">
                    {turn.images.map((src, i) => (
                      <img key={i} src={src} alt={`Uploaded reference ${i + 1}`} className="chat-thumb" />
                    ))}
                  </div>
                ) : null}

                {turn.role === 'assistant' ? (
                  <div className="markdown chat-md">
                    <Markdown
                      components={{
                        a: ({ href, children }) => (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {turn.content}
                    </Markdown>
                  </div>
                ) : (
                  <p className="chat-user-text">{turn.content}</p>
                )}

                {turn.citations && turn.citations.length > 0 ? (
                  <div className="citation-strip">
                    <span className="citation-label">Sources</span>
                    <div className="citation-links">
                      {turn.citations.slice(0, 8).map((c) => (
                        <a
                          key={c.url}
                          href={c.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="citation-pill"
                        >
                          {c.title ? c.title.slice(0, 38) : hostnameOf(c.url)}
                        </a>
                      ))}
                    </div>
                  </div>
                ) : null}

                {turn.role === 'assistant' ? (
                  <div className="chat-actions">
                    <button
                      type="button"
                      className={turn.savedPlanId ? 'btn btn-ghost btn-compact' : 'btn btn-primary btn-compact'}
                      disabled={Boolean(turn.savedPlanId) || savingId === turn.id}
                      onClick={() => void handleSaveTurn(turn, idx)}
                    >
                      {turn.savedPlanId
                        ? 'Saved to My Plans ✓'
                        : savingId === turn.id
                          ? 'Saving…'
                          : 'Save to My Plans'}
                    </button>
                  </div>
                ) : null}

                {isLastAssistant ? (
                  <div className="refine-bar">
                    <span className="refine-label">Customize or refine:</span>
                    <div className="refine-chips">
                      {REFINE_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          className="refine-chip"
                          onClick={() => void sendPrompt(chip)}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </article>
            )
          })}

          {sending ? (
            <article className="chat-bubble assistant thinking">
              <p className="kicker">Miami Glam Guru AI</p>
              <p className="thinking-text">
                {useWebSearch
                  ? 'Analyzing your request & searching live open-source data…'
                  : 'Crafting your personalized recommendation…'}
              </p>
            </article>
          ) : null}
          <div ref={endRef} />
        </section>
      ) : null}

      {/* Interactive Composer + Photo Upload + Customize Drawer */}
      <form className="card composer-card" onSubmit={handleSubmit}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void handlePhotos(e)}
        />

        {photos.length > 0 ? (
          <div className="photo-tray">
            {photos.map((src, idx) => (
              <div key={idx} className="photo-chip">
                <img src={src} alt={`Selected photo ${idx + 1}`} />
                <button
                  type="button"
                  className="photo-remove"
                  aria-label={`Remove photo ${idx + 1}`}
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <label className="sr-only" htmlFor="concierge-prompt">
          Ask Miami Glam Guru
        </label>
        <textarea
          id="concierge-prompt"
          className="composer-input"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={meta.placeholder}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              void sendPrompt()
            }
          }}
        />

        <div className="composer-toolbar">
          <div className="composer-toggles">
            <button
              type="button"
              className="tool-pill"
              disabled={photoBusy || photos.length >= 3}
              onClick={() => fileInputRef.current?.click()}
            >
              {photoBusy ? 'Sizing photo…' : `📷 Photo (${photos.length}/3)`}
            </button>
            <button
              type="button"
              className={useWebSearch ? 'tool-pill active' : 'tool-pill'}
              aria-pressed={useWebSearch}
              onClick={() => setUseWebSearch((v) => !v)}
            >
              {useWebSearch ? '🌐 Live Web: ON' : '🌐 Live Web: OFF'}
            </button>
            <button
              type="button"
              className={showPrefs ? 'tool-pill active' : 'tool-pill'}
              aria-expanded={showPrefs}
              onClick={() => setShowPrefs((v) => !v)}
            >
              ✨ Customize
            </button>
          </div>

          <button
            type="submit"
            className="btn btn-primary composer-send"
            disabled={sending || (!input.trim() && photos.length === 0)}
          >
            {sending ? 'Working…' : 'Ask Guru'}
          </button>
        </div>

        {showPrefs ? (
          <div className="prefs-drawer">
            <div className="prefs-row">
              <span className="prefs-label">Tier focus</span>
              <div className="prefs-chips">
                {(
                  [
                    ['all', 'All 3 Tiers'],
                    ['budget', 'Budget'],
                    ['best_value', 'Best-Value'],
                    ['premium', 'Premium'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={prefs.tier === val ? 'pref-chip active' : 'pref-chip'}
                    onClick={() => setPrefs((p) => ({ ...p, tier: val }))}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="prefs-row">
              <span className="prefs-label">Language</span>
              <div className="prefs-chips">
                <button
                  type="button"
                  className={prefs.lang === 'en' ? 'pref-chip active' : 'pref-chip'}
                  onClick={() => setPrefs((p) => ({ ...p, lang: 'en' }))}
                >
                  English
                </button>
                <button
                  type="button"
                  className={prefs.lang === 'es' ? 'pref-chip active' : 'pref-chip'}
                  onClick={() => setPrefs((p) => ({ ...p, lang: 'es' }))}
                >
                  Español
                </button>
              </div>
            </div>

            <div className="prefs-row">
              <label className="prefs-label" htmlFor="prefs-notes">
                Your custom profile notes (auto-applied)
              </label>
              <input
                id="prefs-notes"
                type="text"
                value={prefs.notes}
                onChange={(e) => setPrefs((p) => ({ ...p, notes: e.target.value }))}
                placeholder="e.g. Melasma-prone, El Paso / Miami, avoid heat devices, budget $150…"
              />
            </div>
          </div>
        ) : null}
      </form>
    </div>
  )
}
