import { useRef, useState, type ChangeEvent } from 'react'
import Markdown from 'react-markdown'
import {
  askConcierge,
  createPlan,
  resizeImageToDataUrl,
  type Citation,
} from '../lib/concierge'
import { useLibrary } from '../lib/library'

const SCAN_PROMPT = [
  'PHOTO SCAN: Please analyze my attached face photo and recommend a customized skincare program.',
  '',
  'Part 1 — Visible skin observations (non-diagnostic): Describe what is visibly noticeable in plain language: texture and smoothness, tone evenness, redness, pigment or melasma-like patches, dryness or flaking, oiliness or shine, visible pores, fine lines, bumps or breakouts, and under-eye area. For each, say how confident the photo allows. Note lighting, shadows, color cast, makeup, filters, or blur that could hide or exaggerate anything. State clearly that this is a visual observation from a photo, not a medical diagnosis.',
  '',
  'Part 2 — My customized skincare program based on those observations:',
  '- Morning routine: steps in order, with how much to use.',
  '- Evening routine: steps in order.',
  '- Weekly extras and frequency (for example, how many nights per week for an exfoliant or retinoid), plus a gentle introduction schedule.',
  '- For each step, Budget, Best-Value, and Premium product options using real, widely available products, with prices labeled advertised or estimated.',
  '- Daytime sun protection: prefer a tinted mineral SPF 30–50+ with iron oxides, which also helps visible light and melasma.',
  '- Conflict and irritation warnings: which actives not to layer together, and signs to stop or slow down.',
  '- Fitzpatrick IV–VI pigment risks: flag post-inflammatory hyperpigmentation, rebound melasma, and keloid risk, and advise caution with harsh scrubs, strong acids, and heat.',
  '- No invasive self-treatment or self-injection instructions. Suggest seeing a board-certified dermatologist for anything that looks concerning, changing, painful, or persistent.',
  '',
  'Keep it scannable with short Markdown headings, bullets, and a simple table for the product tiers.',
].join('\n')

const PREFS_KEY = 'mgg.concierge.prefs.v1'

/** Reuse the Concierge "Customize" preferences (tier focus, language, profile notes) if Emi set them. */
function loadSavedCustomContext(): string {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return ''
    const p = JSON.parse(raw) as { tier?: string; lang?: string; notes?: string }
    const parts: string[] = []
    if (p.tier === 'budget') parts.push('Emphasize Budget-tier options first.')
    if (p.tier === 'best_value') parts.push('Emphasize Best-Value options first.')
    if (p.tier === 'premium') parts.push('Emphasize Premium-tier options first (benchmarked against clinical equivalents).')
    if (p.lang === 'es') parts.push('Respond in polished, warm Spanish (Español).')
    if (typeof p.notes === 'string' && p.notes.trim()) parts.push('Profile / constraints: ' + p.notes.trim())
    return parts.join(' ')
  } catch {
    return ''
  }
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function PhotoScan({
  onPlanSaved,
  onOpenPlans,
}: {
  onPlanSaved: () => void
  onOpenPlans: () => void
}) {
  const { userId, signedIn } = useLibrary()
  const [photo, setPhoto] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<{ reply: string; citations: Citation[]; model: string } | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [errorBanner, setErrorBanner] = useState<{ code: string; message: string; setupUrl?: string } | null>(null)
  const cameraRef = useRef<HTMLInputElement | null>(null)
  const uploadRef = useRef<HTMLInputElement | null>(null)
  const resultRef = useRef<HTMLElement | null>(null)

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhotoBusy(true)
    setErrorBanner(null)
    try {
      const dataUrl = await resizeImageToDataUrl(file)
      setPhoto(dataUrl)
      setResult(null)
      setSavedId(null)
    } catch (err) {
      setErrorBanner({
        code: 'PHOTO_ERROR',
        message: err instanceof Error ? err.message : 'Could not read that photo.',
      })
    } finally {
      setPhotoBusy(false)
    }
  }

  function buildPrompt() {
    const extra = notes.trim()
    return extra ? SCAN_PROMPT + '\n\nAnything else I should know (from me): ' + extra : SCAN_PROMPT
  }

  async function analyze() {
    if (!photo || analyzing) return
    setAnalyzing(true)
    setErrorBanner(null)
    setResult(null)
    setSavedId(null)
    try {
      const res = await askConcierge({
        mode: 'skincare',
        messages: [{ role: 'user', content: buildPrompt() }],
        images: [photo],
        useWebSearch: true,
        customContext: loadSavedCustomContext(),
      })
      if (!res.ok) {
        setErrorBanner({ code: res.code, message: res.message, setupUrl: res.setupUrl })
      } else {
        setResult({ reply: res.reply, citations: res.citations, model: res.model })
        window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
      }
    } finally {
      setAnalyzing(false)
    }
  }

  async function saveResult() {
    if (!result || saving || savedId) return
    setSaving(true)
    try {
      const saved = await createPlan(userId, signedIn, {
        category: 'skincare',
        title: 'Photo Scan · Skincare Program · ' + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        prompt: buildPrompt(),
        response_markdown: result.reply,
        citations: result.citations,
      })
      setSavedId(saved.id)
      onPlanSaved()
    } catch (err) {
      setErrorBanner({
        code: 'SAVE_ERROR',
        message: err instanceof Error ? err.message : 'Could not save this scan.',
      })
    } finally {
      setSaving(false)
    }
  }

  function startOver() {
    setPhoto(null)
    setResult(null)
    setSavedId(null)
    setNotes('')
    setErrorBanner(null)
  }

  return (
    <div className="view scan-view">
      <header className="scan-header">
        <p className="kicker">Photo Scan · Non-Diagnostic</p>
        <h1 className="scan-title">Scan Your Skin</h1>
        <p className="scan-sub">
          Take or upload a clear, bare-face photo in natural light. Your Guru reads what is visible and builds your
          AM &amp; PM skincare program.
        </p>
      </header>

      <section className="card scan-card" aria-label="Photo Scan">
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="user"
          hidden
          onChange={(e) => void handleFile(e)}
        />
        <input ref={uploadRef} type="file" accept="image/*" hidden onChange={(e) => void handleFile(e)} />

        {photo ? (
          <div className="scan-preview">
            <img src={photo} alt="Your face photo for the skin scan" />
          </div>
        ) : (
          <div className="scan-placeholder" aria-hidden="true">
            <span className="scan-placeholder-icon">◎</span>
            <span>Your photo appears here</span>
          </div>
        )}

        <div className="scan-buttons">
          <button
            type="button"
            className="btn btn-primary"
            disabled={photoBusy || analyzing}
            onClick={() => cameraRef.current?.click()}
          >
            {photo ? 'Retake Photo' : 'Take Photo'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={photoBusy || analyzing}
            onClick={() => uploadRef.current?.click()}
          >
            {photoBusy ? 'Preparing…' : photo ? 'Upload Different' : 'Upload Photo'}
          </button>
        </div>

        <details className="scan-notes">
          <summary>Add concerns or notes (optional)</summary>
          <label className="sr-only" htmlFor="scan-notes">
            Concerns or notes
          </label>
          <textarea
            id="scan-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Melasma on cheeks, sensitive to fragrance, wearing sunscreen today"
          />
        </details>

        <button
          type="button"
          className="btn btn-primary scan-analyze"
          disabled={!photo || analyzing || photoBusy}
          onClick={() => void analyze()}
        >
          {analyzing ? 'Reading your photo…' : 'Analyze & Build My Program'}
        </button>
        <p className="scan-fineprint">
          Visual guidance only, not a diagnosis. Lighting and makeup can change how skin looks in a photo.
        </p>
      </section>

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
            </>
          ) : (
            <p className="form-error">{errorBanner.message}</p>
          )}
          <button type="button" className="btn btn-ghost btn-compact" onClick={() => setErrorBanner(null)}>
            Dismiss
          </button>
        </section>
      ) : null}

      {analyzing ? (
        <section className="card scan-thinking" aria-live="polite">
          <p className="kicker">Miami Glam Guru AI</p>
          <p className="thinking-text">Looking at visible skin details and building your skincare program…</p>
        </section>
      ) : null}

      {result ? (
        <section className="card scan-result" ref={resultRef} aria-live="polite">
          <header className="chat-bubble-head">
            <span className="chat-role">Your Scan &amp; Skincare Program</span>
            {result.model ? <span className="chat-model">{result.model}</span> : null}
          </header>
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
              {result.reply}
            </Markdown>
          </div>
          {result.citations.length > 0 ? (
            <div className="citation-strip">
              <span className="citation-label">Sources</span>
              <div className="citation-links">
                {result.citations.slice(0, 8).map((c) => (
                  <a key={c.url} href={c.url} target="_blank" rel="noopener noreferrer" className="citation-pill">
                    {c.title ? c.title.slice(0, 38) : hostnameOf(c.url)}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
          <div className="scan-result-actions">
            <button
              type="button"
              className={savedId ? 'btn btn-ghost' : 'btn btn-primary'}
              disabled={Boolean(savedId) || saving}
              onClick={() => void saveResult()}
            >
              {savedId ? 'Saved to My Plans ✓' : saving ? 'Saving…' : 'Save to My Plans'}
            </button>
            {savedId ? (
              <button type="button" className="btn btn-ghost" onClick={onOpenPlans}>
                View My Plans
              </button>
            ) : null}
            <button type="button" className="btn btn-ghost" onClick={startOver}>
              New Scan
            </button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
