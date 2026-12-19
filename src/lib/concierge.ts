import { supabase } from './supabase'

export type ConciergeMode = 'skincare' | 'fashion' | 'plastic_surgery' | 'research'
export type PlanCategory = ConciergeMode | 'general'

export type Citation = {
  title?: string
  url: string
}

export type ChatTurn = {
  id: string
  role: 'user' | 'assistant'
  content: string
  images?: string[]
  citations?: Citation[]
  model?: string
  savedPlanId?: string
}

export type ConciergePlan = {
  id: string
  user_id: string
  category: PlanCategory
  title: string
  prompt: string
  response_markdown: string
  citations: Citation[]
  custom_notes: string
  created_at: string
  updated_at: string
}

export type ConciergeApiResult =
  | { ok: true; reply: string; citations: Citation[]; model: string }
  | { ok: false; code: string; message: string; setupUrl?: string }

export const MODE_META: Record<
  ConciergeMode,
  {
    label: string
    short: string
    badge: string
    placeholder: string
    starters: string[]
    photoHint: string
  }
> = {
  skincare: {
    label: 'Skincare & Beauty',
    short: 'Skincare',
    badge: '01',
    placeholder: 'Ask for a custom AM/PM routine, upload a face or product photo, or check active conflicts…',
    starters: [
      'Analyze my photo for a customized AM & PM facial routine with real products',
      'Compare Budget, Best-Value & Premium tinted mineral SPFs safe for melasma',
      'Check my skincare actives for conflicts and irritation risk',
    ],
    photoHint: 'Upload a well-lit bare-skin photo or product label (up to 3 photos).',
  },
  fashion: {
    label: 'Fashion',
    short: 'Fashion',
    badge: '02',
    placeholder: 'Upload an outfit or piece to style, or ask for a Miami luxury look across Budget to Premium…',
    starters: [
      'Style this piece into a Miami luxury evening look with shoes, bag & jewelry',
      'Curate a South Beach resort-chic capsule (Budget, Best-Value & Premium)',
      'Suggest flattering silhouettes, colors & accessories for this outfit photo',
    ],
    photoHint: 'Upload a garment, full outfit, or inspiration look (up to 3 photos).',
  },
  plastic_surgery: {
    label: 'Plastic Surgery & Treatments',
    short: 'Surgery & Tx',
    badge: '03',
    placeholder: 'Upload fitted reference angles for sizing & consult prep, or ask for an 8-point procedure dossier…',
    starters: [
      'Review these reference angles for general implant sizing ranges (cc/profile) & surgeon consult questions',
      'Build an 8-point dossier + total cost breakdown (with 20% contingency) for a procedure',
      'Compare heat-free facial & body treatments that avoid triggering melasma',
    ],
    photoHint: 'Use fitted-top or clinical reference photos (AI vision blocks explicit nudity).',
  },
  research: {
    label: 'Open-Source Search',
    short: 'Research',
    badge: '04',
    placeholder: 'Search live clinical trials, FDA clearances, provider vetting, or verified retail deals…',
    starters: [
      'Search clinical evidence (grades A–F) & FDA status for hyperdiluted Radiesse vs Sculptra',
      'Find authorized retailers & current promos for EltaMD UV Clear Tinted SPF',
      'Pull the board certification & facility accreditation checklist for a Miami or El Paso clinic',
    ],
    photoHint: 'Optional: attach a label, ingredient list, or quote screenshot to fact-check.',
  },
}

/**
 * Resize an image file on a client canvas to max 1024px JPEG so mobile uploads
 * stay fast, small, and reliable for the xAI Grok vision API.
 */
export async function resizeImageToDataUrl(file: File, maxDim = 1024, quality = 0.84): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not read that image. Try a JPEG or PNG photo.'))
      el.src = bitmapUrl
    })

    const { naturalWidth: w, naturalHeight: h } = img
    if (!w || !h) throw new Error('Empty image.')

    const scale = Math.min(1, maxDim / Math.max(w, h))
    const targetW = Math.max(16, Math.round(w * scale))
    const targetH = Math.max(16, Math.round(h * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable.')
    ctx.drawImage(img, 0, 0, targetW, targetH)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(bitmapUrl)
  }
}

export async function askConcierge(params: {
  mode: ConciergeMode
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
  images?: string[]
  useWebSearch?: boolean
  customContext?: string
}): Promise<ConciergeApiResult> {
  const { data, error } = await supabase.functions.invoke('mgg-concierge', {
    body: params,
  })

  if (error) {
    return {
      ok: false,
      code: 'INVOKE_ERROR',
      message: error.message || 'Could not reach Miami Glam Guru AI. Make sure you are signed in and online.',
    }
  }

  if (!data || typeof data !== 'object') {
    return {
      ok: false,
      code: 'EMPTY_PAYLOAD',
      message: 'Received an empty response from the concierge service.',
    }
  }

  const obj = data as Record<string, unknown>
  if (typeof obj.error === 'string') {
    return {
      ok: false,
      code: obj.error,
      message: typeof obj.message === 'string' ? obj.message : 'The AI concierge returned an error.',
      setupUrl: typeof obj.setupUrl === 'string' ? obj.setupUrl : undefined,
    }
  }

  const reply = typeof obj.reply === 'string' ? obj.reply : ''
  const citations: Citation[] = Array.isArray(obj.citations)
    ? obj.citations
        .filter((c): c is Citation => Boolean(c) && typeof c === 'object' && typeof (c as Citation).url === 'string')
        .map((c) => ({ url: c.url, ...(c.title ? { title: c.title } : {}) }))
    : []
  const model = typeof obj.model === 'string' ? obj.model : 'grok-4.7'

  if (!reply) {
    return {
      ok: false,
      code: 'EMPTY_REPLY',
      message: 'Grok returned an empty reply. Try adding a bit more detail.',
    }
  }

  return { ok: true, reply, citations, model }
}

function plansCacheKey(userId: string) {
  return `mgg.concierge_plans.v1.${userId}`
}

export function loadCachedPlans(userId: string): ConciergePlan[] {
  try {
    const raw = localStorage.getItem(plansCacheKey(userId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as ConciergePlan[]) : []
  } catch {
    return []
  }
}

function saveCachedPlans(userId: string, plans: ConciergePlan[]) {
  try {
    localStorage.setItem(plansCacheKey(userId), JSON.stringify(plans))
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchPlans(userId: string, signedIn: boolean): Promise<ConciergePlan[]> {
  if (!signedIn) return loadCachedPlans(userId)
  const { data, error } = await supabase
    .from('concierge_plans')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    return loadCachedPlans(userId)
  }

  const plans: ConciergePlan[] = (data ?? []).map((row) => ({
    id: String(row.id),
    user_id: String(row.user_id),
    category: (row.category as PlanCategory) || 'general',
    title: String(row.title ?? 'Saved Plan'),
    prompt: String(row.prompt ?? ''),
    response_markdown: String(row.response_markdown ?? ''),
    citations: Array.isArray(row.citations) ? (row.citations as Citation[]) : [],
    custom_notes: String(row.custom_notes ?? ''),
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  }))

  saveCachedPlans(userId, plans)
  return plans
}

export async function createPlan(
  userId: string,
  signedIn: boolean,
  draft: {
    category: PlanCategory
    title: string
    prompt: string
    response_markdown: string
    citations: Citation[]
    custom_notes?: string
  },
): Promise<ConciergePlan> {
  const now = new Date().toISOString()
  const localPlan: ConciergePlan = {
    id: crypto.randomUUID(),
    user_id: userId,
    category: draft.category,
    title: draft.title.trim() || 'Saved Concierge Plan',
    prompt: draft.prompt,
    response_markdown: draft.response_markdown,
    citations: draft.citations,
    custom_notes: draft.custom_notes ?? '',
    created_at: now,
    updated_at: now,
  }

  if (!signedIn) {
    const next = [localPlan, ...loadCachedPlans(userId)]
    saveCachedPlans(userId, next)
    return localPlan
  }

  const { data, error } = await supabase
    .from('concierge_plans')
    .insert({
      user_id: userId,
      category: localPlan.category,
      title: localPlan.title,
      prompt: localPlan.prompt,
      response_markdown: localPlan.response_markdown,
      citations: localPlan.citations,
      custom_notes: localPlan.custom_notes,
    })
    .select('*')
    .single()

  if (error || !data) {
    throw new Error(error?.message || 'Could not save plan to Supabase.')
  }

  const saved: ConciergePlan = {
    id: String(data.id),
    user_id: String(data.user_id),
    category: (data.category as PlanCategory) || localPlan.category,
    title: String(data.title),
    prompt: String(data.prompt ?? ''),
    response_markdown: String(data.response_markdown),
    citations: Array.isArray(data.citations) ? (data.citations as Citation[]) : [],
    custom_notes: String(data.custom_notes ?? ''),
    created_at: String(data.created_at),
    updated_at: String(data.updated_at),
  }

  const cached = loadCachedPlans(userId).filter((p) => p.id !== saved.id)
  saveCachedPlans(userId, [saved, ...cached])
  return saved
}

export async function updatePlan(
  userId: string,
  signedIn: boolean,
  id: string,
  patch: { title?: string; custom_notes?: string; response_markdown?: string; category?: PlanCategory },
): Promise<ConciergePlan> {
  const now = new Date().toISOString()
  if (!signedIn) {
    const list = loadCachedPlans(userId)
    const updated = list.map((p) => (p.id === id ? { ...p, ...patch, updated_at: now } : p))
    saveCachedPlans(userId, updated)
    const found = updated.find((p) => p.id === id)
    if (!found) throw new Error('Plan not found.')
    return found
  }

  const { data, error } = await supabase
    .from('concierge_plans')
    .update({ ...patch, updated_at: now })
    .eq('id', id)
    .select('*')
    .single()

  if (error || !data) {
    throw new Error(error?.message || 'Could not update plan.')
  }

  const saved: ConciergePlan = {
    id: String(data.id),
    user_id: String(data.user_id),
    category: (data.category as PlanCategory) || 'general',
    title: String(data.title),
    prompt: String(data.prompt ?? ''),
    response_markdown: String(data.response_markdown),
    citations: Array.isArray(data.citations) ? (data.citations as Citation[]) : [],
    custom_notes: String(data.custom_notes ?? ''),
    created_at: String(data.created_at),
    updated_at: String(data.updated_at),
  }

  const list = loadCachedPlans(userId).map((p) => (p.id === id ? saved : p))
  saveCachedPlans(userId, list)
  return saved
}

export async function deletePlan(userId: string, signedIn: boolean, id: string): Promise<void> {
  if (signedIn) {
    const { error } = await supabase.from('concierge_plans').delete().eq('id', id)
    if (error) throw new Error(error.message)
  }
  const next = loadCachedPlans(userId).filter((p) => p.id !== id)
  saveCachedPlans(userId, next)
}
