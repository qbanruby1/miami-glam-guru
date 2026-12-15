import type { PriceCell, PriceLabel, TripBudget } from './types'

export const BUDGET_FIELDS = [
  ['procedure_cost', 'Procedure'],
  ['anesthesia', 'Anesthesia'],
  ['facility', 'Facility'],
  ['labs', 'Pre-op labs / clearance'],
  ['supplies', 'Meds, garments, supplies'],
  ['travel', 'Flights'],
  ['companion', 'Companion travel'],
  ['recovery_housing', 'Recovery housing / nursing'],
] as const

export type BudgetField = (typeof BUDGET_FIELDS)[number][0]

export function tripMath(budget: Pick<TripBudget, BudgetField | 'contingency_pct'>): {
  subtotal: number
  contingency: number
  total: number
} {
  const subtotal = roundMoney(BUDGET_FIELDS.reduce((sum, [key]) => sum + (Number(budget[key]) || 0), 0))
  const pct = clampContingency(Number(budget.contingency_pct) || 0)
  const contingency = roundMoney(subtotal * (pct / 100))
  return { subtotal, contingency, total: roundMoney(subtotal + contingency) }
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

export function clampContingency(value: number): number {
  if (!Number.isFinite(value)) return 20
  return Math.min(25, Math.max(15, Math.round(value)))
}

export function formatUSD(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
}

export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[$,\s]/g, '')
  if (!cleaned) return null
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  return Number.isFinite(value) ? roundMoney(value) : null
}

export function emptyPrice(): PriceCell {
  return { amount: '', label: 'estimated', as_of: '', source: '' }
}

export function normalizeLabel(value: unknown): PriceLabel {
  if (value === 'advertised' || value === 'estimated' || value === 'confirmed') return value
  return 'estimated'
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
