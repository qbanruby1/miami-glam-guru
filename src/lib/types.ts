export type SyncMeta = {
  _pending?: boolean
}

export type DossierEntry = {
  done: boolean
  note: string
}

export type Dossier = SyncMeta & {
  id: string
  user_id: string
  title: string
  entries: DossierEntry[]
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type DisciplinaryStatus = '' | 'missing' | 'none_shown' | 'action_found'

export type Vetting = SyncMeta & {
  id: string
  user_id: string
  provider_name: string
  license_verified: boolean
  npi_checked: boolean
  board_certified: boolean
  facility_accredited: boolean
  anesthesia_qualified: boolean
  transfer_agreement: boolean
  disciplinary_reviewed: boolean
  disciplinary_status: DisciplinaryStatus
  notes: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type TripBudget = SyncMeta & {
  id: string
  user_id: string
  title: string
  procedure_cost: number
  anesthesia: number
  facility: number
  labs: number
  supplies: number
  travel: number
  companion: number
  recovery_housing: number
  contingency_pct: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type PriceLabel = 'advertised' | 'estimated' | 'confirmed'

export type PriceCell = {
  amount: string
  label: PriceLabel
  as_of: string
  source: string
}

export type ComparisonLine = {
  id: string
  item: string
  budget: PriceCell
  best_value: PriceCell
  premium: PriceCell
}

export type ValueComparison = SyncMeta & {
  id: string
  user_id: string
  title: string
  rows: ComparisonLine[]
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type PersonalNote = SyncMeta & {
  id: string
  user_id: string
  title: string
  body_md: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type AcademyNote = SyncMeta & {
  id: string
  user_id: string
  category: string
  course: string
  body_md: string
  studied: boolean
  created_at: string
  updated_at: string
}

export type AcademyFile = {
  id: string
  user_id: string
  category: string
  course: string
  title: string
  storage_path: string
  mime_type: string
  size_bytes: number
  sort: number
  created_at: string
}

export type AcademyLink = {
  id: string
  category: string
  course: string
  title: string
  url: string
  kind: string
  sort: number
}

export type CacheBlob = {
  procedure_dossiers: Dossier[]
  provider_vettings: Vetting[]
  trip_budgets: TripBudget[]
  value_comparisons: ValueComparison[]
  personal_notes: PersonalNote[]
  academy_notes: AcademyNote[]
  academy_files: AcademyFile[]
}

export function emptyCache(): CacheBlob {
  return {
    procedure_dossiers: [],
    provider_vettings: [],
    trip_budgets: [],
    value_comparisons: [],
    personal_notes: [],
    academy_notes: [],
    academy_files: [],
  }
}
