export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024
export const SIGNED_URL_SECONDS = 120

export function courseSlug(course: string): string {
  const slug = course
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 80)
  return slug || 'course'
}

export function safeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? 'file'
  const cleaned = base.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  return (cleaned || 'file').slice(0, 120)
}

export function academyObjectPath(userId: string, course: string, fileName: string, id: string): string {
  if (!userId || userId.includes('/') || userId.includes('..')) {
    throw new Error('The signed-in account cannot be used as a file folder.')
  }
  const path = `${userId}/${courseSlug(course)}/${id}-${safeFileName(fileName)}`
  const parts = path.split('/')
  if (parts.length !== 3 || parts[0] !== userId || parts.some((part) => part === '' || part.includes('..'))) {
    throw new Error('Could not build a private file path.')
  }
  return path
}

export function fileTooLarge(size: number): boolean {
  return size > MAX_UPLOAD_BYTES
}

export function mimeOf(file: { type: string; name: string }): string {
  if (file.type) return file.type
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return 'application/pdf'
  if (ext === 'pptx') {
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  }
  return 'application/octet-stream'
}

export function isPdf(file: { mime_type: string; title: string; storage_path: string }): boolean {
  return (
    file.mime_type === 'application/pdf' ||
    /\.pdf$/i.test(file.title) ||
    /\.pdf$/i.test(file.storage_path)
  )
}

export function isPptx(file: { mime_type: string; title: string; storage_path: string }): boolean {
  return (
    file.mime_type.includes('presentation') ||
    /\.pptx?$/i.test(file.title) ||
    /\.pptx?$/i.test(file.storage_path)
  )
}
