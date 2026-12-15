import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CatalogCourse } from './catalog'
import { CATALOG } from './catalog'
import { friendlyError } from './errors'
import { academyObjectPath, fileTooLarge, mimeOf, SIGNED_URL_SECONDS, isPdf, isPptx } from './paths'
import {
  cacheKey,
  coerceAcademyFile,
  coerceAcademyNote,
  coerceBudget,
  coerceComparison,
  coerceDossier,
  coercePersonalNote,
  coerceVetting,
  loadCache,
  mergeById,
  mergeNotes,
  stripPending,
  upsertById,
} from './records'
import { supabase } from './supabase'
import type { AcademyFile, AcademyLink, AcademyNote, CacheBlob, Dossier, PersonalNote, TripBudget, ValueComparison, Vetting } from './types'

type Phase = 'local' | 'syncing' | 'synced' | 'offline' | 'error'

type OpenResult = { url: string; mode: 'view' | 'download' } | { error: string }

type LibraryValue = {
  phase: Phase
  syncError: string | null
  signedIn: boolean
  userId: string
  catalog: CatalogCourse[]
  dossiers: Dossier[]
  vettings: Vetting[]
  budgets: TripBudget[]
  comparisons: ValueComparison[]
  notes: PersonalNote[]
  academyNotes: AcademyNote[]
  academyFiles: AcademyFile[]
  academyLinks: AcademyLink[]
  saveDossier: (row: Dossier) => void
  saveVetting: (row: Vetting) => void
  saveBudget: (row: TripBudget) => void
  saveComparison: (row: ValueComparison) => void
  saveNote: (row: PersonalNote) => void
  saveAcademyNote: (row: AcademyNote) => void
  removeDossier: (row: Dossier) => void
  removeVetting: (row: Vetting) => void
  removeBudget: (row: TripBudget) => void
  removeComparison: (row: ValueComparison) => void
  removeNote: (row: PersonalNote) => void
  uploadAcademyFiles: (
    course: CatalogCourse,
    files: File[],
    onProgress: (message: string) => void,
  ) => Promise<{ ok: string[]; errors: string[] }>
  openAcademyFile: (file: AcademyFile) => Promise<OpenResult>
  removeAcademyFile: (file: AcademyFile) => Promise<void>
}

function linksKey(userId: string): string {
  return `mgg.links.v1.${userId}`
}

function loadLinks(userId: string): AcademyLink[] {
  try {
    const raw = localStorage.getItem(linksKey(userId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((row): row is AcademyLink => Boolean(row) && typeof row === 'object' && typeof (row as AcademyLink).url === 'string')
      .filter((row) => row.url.startsWith('https://'))
  } catch {
    return []
  }
}

const LibraryContext = createContext<LibraryValue | null>(null)

type TableName =
  | 'procedure_dossiers'
  | 'provider_vettings'
  | 'trip_budgets'
  | 'value_comparisons'
  | 'personal_notes'
  | 'academy_notes'

export function LibraryProvider({
  userId,
  signedIn,
  children,
}: {
  userId: string
  signedIn: boolean
  children: ReactNode
}) {
  const cacheRef = useRef<CacheBlob>(loadCache(userId))
  const [cache, setCache] = useState<CacheBlob>(cacheRef.current)
  const [catalog, setCatalog] = useState<CatalogCourse[]>(CATALOG)
  const [academyLinks, setAcademyLinks] = useState<AcademyLink[]>(() => loadLinks(userId))
  const [phase, setPhase] = useState<Phase>(signedIn && navigator.onLine ? 'syncing' : 'local')
  const [syncError, setSyncError] = useState<string | null>(null)
  const queue = useRef(Promise.resolve())

  function commit(next: CacheBlob) {
    cacheRef.current = next
    setCache(next)
    try {
      localStorage.setItem(cacheKey(userId), JSON.stringify(next))
    } catch {
      // The on-device copy can fail if storage is full. The screen still holds the edit.
    }
  }

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.current.then(task, task)
    queue.current = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  function stamp<T extends { user_id: string; updated_at: string; _pending?: boolean }>(row: T): T {
    return { ...row, user_id: userId, updated_at: new Date().toISOString(), _pending: true }
  }

  async function pushOne(table: TableName, row: { id: string; _pending?: boolean }): Promise<void> {
    const payload = stripPending(row)
    const { error } = await supabase.from(table).upsert(payload)
    if (error?.code === '23505' && table === 'academy_notes') {
      const note = row as AcademyNote
      const existing = await supabase
        .from('academy_notes')
        .select('*')
        .eq('category', note.category)
        .eq('course', note.course)
        .maybeSingle()
      if (existing.error || !existing.data) {
        throw new Error(friendlyError(existing.error?.message ?? 'Could not save the course note.'))
      }
      const adopted = coerceAcademyNote(existing.data as Record<string, unknown>)
      adopted.body_md = note.body_md
      adopted.studied = note.studied
      adopted.updated_at = note.updated_at
      adopted.user_id = userId
      const write = await supabase.from('academy_notes').upsert(stripPending(adopted))
      if (write.error) throw new Error(friendlyError(write.error.message))
      commit({
        ...cacheRef.current,
        academy_notes: cacheRef.current.academy_notes
          .filter((item) => item.id !== note.id)
          .concat({ ...adopted, _pending: false }),
      })
      return
    }
    if (error) throw new Error(friendlyError(error.message))
  }

  async function drain(table: TableName) {
    const seen = new Set<string>()
    while (true) {
      const pending = (cacheRef.current[table] as { id: string; updated_at: string; _pending?: boolean }[]).filter(
        (row) => row._pending,
      )
      const row = pending.find((item) => !seen.has(`${item.id}:${item.updated_at}`))
      if (!row) return
      seen.add(`${row.id}:${row.updated_at}`)
      const updatedAt = row.updated_at
      await pushOne(table, row)
      const current = (cacheRef.current[table] as { id: string; updated_at: string; _pending?: boolean }[]).find(
        (item) => item.id === row.id,
      )
      if (current && current.updated_at === updatedAt) {
        commit(replaceRow(cacheRef.current, table, { ...current, _pending: false }))
      }
    }
  }

  async function pullAll() {
    const [dossiers, vettings, budgets, comparisons, notes, academyNotes, files] = await Promise.all([
      pull('procedure_dossiers', coerceDossier),
      pull('provider_vettings', coerceVetting),
      pull('trip_budgets', coerceBudget),
      pull('value_comparisons', coerceComparison),
      pull('personal_notes', coercePersonalNote),
      pull('academy_notes', coerceAcademyNote),
      pull('academy_files', coerceAcademyFile),
    ])
    const latest = cacheRef.current
    commit({
      procedure_dossiers: mergeById(latest.procedure_dossiers, dossiers),
      provider_vettings: mergeById(latest.provider_vettings, vettings),
      trip_budgets: mergeById(latest.trip_budgets, budgets),
      value_comparisons: mergeById(latest.value_comparisons, comparisons),
      personal_notes: mergeById(latest.personal_notes, notes),
      academy_notes: mergeNotes(latest.academy_notes, academyNotes),
      academy_files: files,
    })
  }

  async function pullCatalog() {
    const { data, error } = await supabase
      .from('academy_catalog')
      .select('category, category_sort, course, course_sort')
      .order('category_sort')
      .order('course_sort')
    if (error || !data?.length) return
    setCatalog(
      data.map((row) => ({
        category: String(row.category),
        category_sort: Number(row.category_sort),
        course: String(row.course),
        course_sort: Number(row.course_sort),
      })),
    )
  }

  async function pullLinks() {
    const { data, error } = await supabase
      .from('academy_links')
      .select('id, category, course, title, url, kind, sort')
      .order('sort')
    if (error || !data) return
    const rows = data
      .map((row) => ({
        id: String(row.id),
        category: String(row.category),
        course: String(row.course),
        title: String(row.title),
        url: String(row.url),
        kind: String(row.kind),
        sort: Number(row.sort),
      }))
      .filter((row) => row.url.startsWith('https://'))
    setAcademyLinks(rows)
    try {
      localStorage.setItem(linksKey(userId), JSON.stringify(rows))
    } catch {
      // Links are re-fetched on the next sync if the device copy cannot be saved.
    }
  }

  async function fullSync() {
    if (!signedIn) {
      setPhase('local')
      return
    }
    if (!navigator.onLine) {
      setPhase('offline')
      return
    }
    setPhase('syncing')
    setSyncError(null)
    try {
      for (const table of [
        'procedure_dossiers',
        'provider_vettings',
        'trip_budgets',
        'value_comparisons',
        'personal_notes',
        'academy_notes',
      ] as const) {
        await drain(table)
      }
      await pullAll()
      await pullCatalog()
      await pullLinks()
      setPhase('synced')
    } catch (reason) {
      setSyncError(reason instanceof Error ? reason.message : 'Could not sync.')
      setPhase(navigator.onLine ? 'error' : 'offline')
    }
  }

  function saveRow<T extends { id: string; user_id: string; updated_at: string; _pending?: boolean }>(
    table: TableName,
    row: T,
  ) {
    const next = stamp(row)
    commit(replaceRow(cacheRef.current, table, next))
    if (!signedIn) {
      setPhase('local')
      return
    }
    void enqueue(async () => {
      if (!navigator.onLine) {
        setPhase('offline')
        return
      }
      try {
        await drain(table)
        setPhase('synced')
        setSyncError(null)
      } catch (reason) {
        setSyncError(reason instanceof Error ? reason.message : 'Could not sync.')
        setPhase('error')
      }
    })
  }

  function removeOwned<T extends { id: string; user_id: string; updated_at: string; deleted_at: string | null }>(
    table: TableName,
    row: T,
  ) {
    saveRow(table, { ...row, deleted_at: new Date().toISOString() })
  }

  useEffect(() => {
    const onOnline = () => void enqueue(fullSync)
    const onOffline = () => setPhase('offline')
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    void enqueue(fullSync)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
    // The sync loop closes over the signed-in user for this provider instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, userId])

  const value = useMemo<LibraryValue>(
    () => ({
      phase,
      syncError,
      signedIn,
      userId,
      catalog,
      dossiers: cache.procedure_dossiers,
      vettings: cache.provider_vettings,
      budgets: cache.trip_budgets,
      comparisons: cache.value_comparisons,
      notes: cache.personal_notes,
      academyNotes: cache.academy_notes,
      academyFiles: cache.academy_files,
      academyLinks,
      saveDossier: (row) => saveRow('procedure_dossiers', row),
      saveVetting: (row) => saveRow('provider_vettings', row),
      saveBudget: (row) => saveRow('trip_budgets', row),
      saveComparison: (row) => saveRow('value_comparisons', row),
      saveNote: (row) => saveRow('personal_notes', row),
      saveAcademyNote: (row) => saveRow('academy_notes', row),
      removeDossier: (row) => removeOwned('procedure_dossiers', row),
      removeVetting: (row) => removeOwned('provider_vettings', row),
      removeBudget: (row) => removeOwned('trip_budgets', row),
      removeComparison: (row) => removeOwned('value_comparisons', row),
      removeNote: (row) => removeOwned('personal_notes', row),
      uploadAcademyFiles: (course, files, onProgress) => enqueue(() => uploadFiles(course, files, onProgress)),
      openAcademyFile: (file) => openFile(file),
      removeAcademyFile: (file) => enqueue(() => removeFile(file)),
    }),
    // save helpers close over the latest cache ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cache, catalog, academyLinks, phase, syncError, signedIn, userId],
  )

  async function uploadFiles(course: CatalogCourse, files: File[], onProgress: (message: string) => void) {
    const ok: string[] = []
    const errors: string[] = []
    if (!signedIn) return { ok, errors: ['Sign in to upload materials.'] }
    if (!navigator.onLine) {
      return { ok, errors: ['A connection is needed to upload. Your notes stay saved on this device.'] }
    }
    let sortBase = cacheRef.current.academy_files
      .filter((file) => file.category === course.category && file.course === course.course)
      .reduce((max, file) => Math.max(max, file.sort), 0)
    for (const file of files) {
      if (fileTooLarge(file.size)) {
        errors.push(`“${file.name}” is over 50 MB, so it was not uploaded. Choose a smaller PDF or presentation.`)
        continue
      }
      onProgress(`Uploading ${file.name}`)
      const id = crypto.randomUUID()
      let storagePath = ''
      try {
        storagePath = academyObjectPath(userId, course.course, file.name, id)
        const contentType = mimeOf(file)
        const uploaded = await supabase.storage.from('academy').upload(storagePath, file, {
          contentType,
          upsert: false,
        })
        if (uploaded.error) throw new Error(friendlyError(uploaded.error.message))
        sortBase += 1
        const row: AcademyFile = {
          id,
          user_id: userId,
          category: course.category,
          course: course.course,
          title: file.name,
          storage_path: storagePath,
          mime_type: contentType,
          size_bytes: file.size,
          sort: sortBase,
          created_at: new Date().toISOString(),
        }
        const inserted = await supabase.from('academy_files').insert(row).select().single()
        if (inserted.error) {
          await supabase.storage.from('academy').remove([storagePath])
          throw new Error(friendlyError(inserted.error.message))
        }
        commit({
          ...cacheRef.current,
          academy_files: upsertById(cacheRef.current.academy_files, coerceAcademyFile(inserted.data as Record<string, unknown>)),
        })
        ok.push(file.name)
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : 'Could not upload that file.'
        errors.push(`${file.name}: ${message}`)
      }
    }
    onProgress('')
    return { ok, errors }
  }

  async function openFile(file: AcademyFile): Promise<OpenResult> {
    if (!signedIn) return { error: 'Sign in to open materials.' }
    if (!navigator.onLine) {
      return { error: 'A connection is needed to open this file. Your notes are still saved on this device.' }
    }
    const download = !isPdf(file)
    const signed = await supabase.storage.from('academy').createSignedUrl(
      file.storage_path,
      SIGNED_URL_SECONDS,
      download ? { download: file.title || true } : undefined,
    )
    if (signed.error || !signed.data?.signedUrl) {
      return { error: friendlyError(signed.error?.message ?? 'Could not open the file.') }
    }
    return { url: signed.data.signedUrl, mode: isPdf(file) ? 'view' : isPptx(file) ? 'download' : 'download' }
  }

  async function removeFile(file: AcademyFile) {
    if (!signedIn || !navigator.onLine) {
      throw new Error('A connection is needed to remove this file.')
    }
    const removed = await supabase.storage.from('academy').remove([file.storage_path])
    if (removed.error) throw new Error(friendlyError(removed.error.message))
    const deleted = await supabase.from('academy_files').delete().eq('id', file.id)
    if (deleted.error) throw new Error(friendlyError(deleted.error.message))
    commit({
      ...cacheRef.current,
      academy_files: cacheRef.current.academy_files.filter((item) => item.id !== file.id),
    })
  }

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

function replaceRow(cache: CacheBlob, table: TableName, row: { id: string; _pending?: boolean }): CacheBlob {
  const rows = cache[table] as { id: string }[]
  return { ...cache, [table]: upsertById(rows, row) } as CacheBlob
}

async function pull<T>(table: string, coerce: (row: Record<string, unknown>) => T): Promise<T[]> {
  const { data, error } = await supabase.from(table).select('*')
  if (error) throw new Error(friendlyError(error.message))
  return (data ?? []).map((row) => coerce(row as Record<string, unknown>))
}

export function useLibrary(): LibraryValue {
  const value = useContext(LibraryContext)
  if (!value) throw new Error('The library is only available once you are signed in.')
  return value
}
