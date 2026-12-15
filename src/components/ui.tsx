import type { ReactNode } from 'react'

export function Disclaimer() {
  return (
    <footer className="disclaimer">
      Educational only. This is not medical advice. It does not diagnose, prescribe, or guarantee results. Defer to
      your providers, including your surgeon’s discharge orders and your licensed clinicians.
    </footer>
  )
}

export function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim()
  if (!needle) return <>{text}</>
  const expression = new RegExp(`(${escapeRegExp(needle)})`, 'ig')
  const parts = text.split(expression)
  const lowered = needle.toLowerCase()
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === lowered ? <mark key={index}>{part}</mark> : <span key={index}>{part}</span>,
      )}
    </>
  )
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Ring({ value }: { value: number }) {
  const radius = 16
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <svg className="ring" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r={radius} fill="none" stroke="currentColor" strokeWidth="2" opacity="0.35" />
      <circle
        cx="22"
        cy="22"
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped)}
        transform="rotate(-90 22 22)"
      />
    </svg>
  )
}

export function SyncNote({ phase, error }: { phase: string; error: string | null }) {
  const label =
    phase === 'synced'
      ? 'Synced'
      : phase === 'syncing'
        ? 'Syncing'
        : phase === 'offline'
          ? 'Offline. Saved on this device'
          : phase === 'error'
            ? error || 'Saved on this device. Sync needs attention'
            : 'Saved on this device'
  return (
    <p className="sync-note" role="status">
      {label}
    </p>
  )
}
