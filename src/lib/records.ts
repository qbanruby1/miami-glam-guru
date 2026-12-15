import { emptyPrice, normalizeLabel } from './money'
import type {
  AcademyFile,
  AcademyNote,
  CacheBlob,
  ComparisonLine,
  DisciplinaryStatus,
  Dossier,
  DossierEntry,
  PersonalNote,
  PriceCell,
  TripBudget,
  ValueComparison,
  Vetting,
} from './types'
import { emptyCache } from './types'

export function nowIso(): string {
  return new Date().toISOString()
}

export function newId(): string {
  return crypto.randomUUID()
}

function base(userId: string) {
  const now = nowIso()
  return { id: newId(), user_id: userId, created_at: now, updated_at: now, deleted_at: null as string | null }
}

export function blankDossier(userId: string): Dossier {
  return { ...base(userId), title: '', entries: Array.from({ length: 8 }, () => ({ done: false, note: '' })) }
}

export function blankVetting(userId: string): Vetting {
  return {
    ...base(userId),
    provider_name: '',
    license_verified: false,
    npi_checked: false,
    board_certified: false,
    facility_accredited: false,
    anesthesia_qualified: false,
    transfer_agreement: false,
    disciplinary_reviewed: false,
    disciplinary_status: '',
    notes: '',
  }
}

export function blankBudget(userId: string): TripBudget {
  return {
    ...base(userId),
    title: '',
    procedure_cost: 0,
    anesthesia: 0,
    facility: 0,
    labs: 0,
    supplies: 0,
    travel: 0,
    companion: 0,
    recovery_housing: 0,
    contingency_pct: 20,
  }
}

export function blankComparison(userId: string): ValueComparison {
  return { ...base(userId), title: '', rows: [blankComparisonLine()] }
}

export function blankComparisonLine(): ComparisonLine {
  return { id: newId(), item: '', budget: emptyPrice(), best_value: emptyPrice(), premium: emptyPrice() }
}

export function blankNote(userId: string): PersonalNote {
  return { ...base(userId), title: '', body_md: '' }
}

export function blankAcademyNote(userId: string, category: string, course: string): AcademyNote {
  const now = nowIso()
  return {
    id: newId(),
    user_id: userId,
    category,
    course,
    body_md: '',
    studied: false,
    created_at: now,
    updated_at: now,
  }
}

export function stripPending<T extends { _pending?: boolean }>(row: T): Omit<T, '_pending'> {
  const copy = { ...row }
  delete copy._pending
  return copy
}

export function upsertById<T extends { id: string }>(rows: T[], row: T): T[] {
  const index = rows.findIndex((item) => item.id === row.id)
  if (index === -1) return [row, ...rows]
  return rows.map((item) => (item.id === row.id ? row : item))
}

export function mergeById<T extends { id: string; _pending?: boolean }>(local: T[], remote: T[]): T[] {
  const pending = local.filter((row) => row._pending)
  const pendingIds = new Set(pending.map((row) => row.id))
  return [...remote.filter((row) => !pendingIds.has(row.id)).map((row) => ({ ...row, _pending: false })), ...pending]
}

export function mergeNotes(local: AcademyNote[], remote: AcademyNote[]): AcademyNote[] {
  const pending = local.filter((row) => row._pending)
  const keys = new Set(pending.map((row) => `${row.category}\u0000${row.course}`))
  const ids = new Set(pending.map((row) => row.id))
  const kept = remote
    .filter((row) => !ids.has(row.id) && !keys.has(`${row.category}\u0000${row.course}`))
    .map((row) => ({ ...row, _pending: false }))
  return [...kept, ...pending]
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function bool(value: unknown): boolean {
  return value === true
}

function num(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function iso(value: unknown): string {
  return typeof value === 'string' && value ? value : nowIso()
}

function nullableIso(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null
}

function status(value: unknown): Vetting['disciplinary_status'] {
  if (value === 'missing' || value === 'none_shown' || value === 'action_found' || value === '') return value
  return ''
}

function entries(value: unknown): DossierEntry[] {
  const parsed = typeof value === 'string' ? safeJson(value) : value
  if (!Array.isArray(parsed)) return Array.from({ length: 8 }, () => ({ done: false, note: '' }))
  const mapped = parsed.slice(0, 8).map((item) => {
    const record = asRecord(item)
    return { done: bool(record.done), note: str(record.note) }
  })
  while (mapped.length < 8) mapped.push({ done: false, note: '' })
  return mapped
}

function price(value: unknown): PriceCell {
  const record = asRecord(value)
  return {
    amount: str(record.amount),
    label: normalizeLabel(record.label),
    as_of: str(record.as_of),
    source: str(record.source),
  }
}

function lines(value: unknown): ComparisonLine[] {
  const parsed = typeof value === 'string' ? safeJson(value) : value
  if (!Array.isArray(parsed)) return []
  return parsed.map((item) => {
    const record = asRecord(item)
    return {
      id: str(record.id) || newId(),
      item: str(record.item),
      budget: price(record.budget),
      best_value: price(record.best_value),
      premium: price(record.premium),
    }
  })
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value) as unknown
  } catch {
    return null
  }
}

export function coerceDossier(row: Record<string, unknown>): Dossier {
  return {
    id: str(row.id),
    user_id: str(row.user_id),
    title: str(row.title),
    entries: entries(row.entries),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    deleted_at: nullableIso(row.deleted_at),
    _pending: bool(row._pending),
  }
}

export function coerceVetting(row: Record<string, unknown>): Vetting {
  return {
    id: str(row.id),
    user_id: str(row.user_id),
    provider_name: str(row.provider_name),
    license_verified: bool(row.license_verified),
    npi_checked: bool(row.npi_checked),
    board_certified: bool(row.board_certified),
    facility_accredited: bool(row.facility_accredited),
    anesthesia_qualified: bool(row.anesthesia_qualified),
    transfer_agreement: bool(row.transfer_agreement),
    disciplinary_reviewed: bool(row.disciplinary_reviewed),
    disciplinary_status: status(row.disciplinary_status) as DisciplinaryStatus,
    notes: str(row.notes),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    deleted_at: nullableIso(row.deleted_at),
    _pending: bool(row._pending),
  }
}

export function coerceBudget(row: Record<string, unknown>): TripBudget {
  return {
    id: str(row.id),
    user_id: str(row.user_id),
    title: str(row.title),
    procedure_cost: num(row.procedure_cost),
    anesthesia: num(row.anesthesia),
    facility: num(row.facility),
    labs: num(row.labs),
    supplies: num(row.supplies),
    travel: num(row.travel),
    companion: num(row.companion),
    recovery_housing: num(row.recovery_housing),
    contingency_pct: num(row.contingency_pct) || 20,
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    deleted_at: nullableIso(row.deleted_at),
    _pending: bool(row._pending),
  }
}

export function coerceComparison(row: Record<string, unknown>): ValueComparison {
  return {
    id: str(row.id),
    user_id: str(row.user_id),
    title: str(row.title),
    rows: lines(row.rows),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    deleted_at: nullableIso(row.deleted_at),
    _pending: bool(row._pending),
  }
}

export function coercePersonalNote(row: Record<string, unknown>): PersonalNote {
  return {
    id: str(row.id),
    user_id: str(row.user_id),
    title: str(row.title),
    body_md: str(row.body_md),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    deleted_at: nullableIso(row.deleted_at),
    _pending: bool(row._pending),
  }
}

export function coerceAcademyNote(row: Record<string, unknown>): AcademyNote {
  return {
    id: str(row.id),
    user_id: str(row.user_id),
    category: str(row.category),
    course: str(row.course),
    body_md: str(row.body_md),
    studied: bool(row.studied),
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    _pending: bool(row._pending),
  }
}

export function coerceAcademyFile(row: Record<string, unknown>): AcademyFile {
  return {
    id: str(row.id),
    user_id: str(row.user_id),
    category: str(row.category),
    course: str(row.course),
    title: str(row.title),
    storage_path: str(row.storage_path),
    mime_type: str(row.mime_type),
    size_bytes: num(row.size_bytes),
    sort: num(row.sort),
    created_at: iso(row.created_at),
  }
}

export function coerceCache(value: unknown): CacheBlob {
  const record = asRecord(value)
  const list = <T>(key: string, coerce: (row: Record<string, unknown>) => T): T[] => {
    const rows = record[key]
    if (!Array.isArray(rows)) return []
    return rows.filter((row) => row && typeof row === 'object').map((row) => coerce(row as Record<string, unknown>))
  }
  return {
    procedure_dossiers: list('procedure_dossiers', coerceDossier).filter((row) => row.id),
    provider_vettings: list('provider_vettings', coerceVetting).filter((row) => row.id),
    trip_budgets: list('trip_budgets', coerceBudget).filter((row) => row.id),
    value_comparisons: list('value_comparisons', coerceComparison).filter((row) => row.id),
    personal_notes: list('personal_notes', coercePersonalNote).filter((row) => row.id),
    academy_notes: list('academy_notes', coerceAcademyNote).filter((row) => row.id),
    academy_files: list('academy_files', coerceAcademyFile).filter((row) => row.id),
  }
}

export function loadCache(userId: string): CacheBlob {
  try {
    const raw = localStorage.getItem(cacheKey(userId))
    if (!raw) return emptyCache()
    return coerceCache(JSON.parse(raw) as unknown)
  } catch {
    return emptyCache()
  }
}

export function cacheKey(userId: string): string {
  return `mgg.cache.v1.${userId}`
}

export function live<T extends { deleted_at?: string | null }>(rows: T[]): T[] {
  return rows.filter((row) => !row.deleted_at)
}
