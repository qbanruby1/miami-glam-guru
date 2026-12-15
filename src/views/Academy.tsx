import { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Ring } from '../components/ui'
import type { CatalogCourse } from '../lib/catalog'
import { catalogKey } from '../lib/catalog'
import { useLibrary } from '../lib/library'
import { formatBytes } from '../lib/money'
import { isPdf, isPptx } from '../lib/paths'
import { blankAcademyNote } from '../lib/records'
import type { AcademyFile, AcademyLink, AcademyNote } from '../lib/types'

type Group = {
  category: string
  sort: number
  courses: {
    course: string
    sort: number
    files: AcademyFile[]
    links: AcademyLink[]
  }[]
}

export function Academy() {
  const library = useLibrary()
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const groups = useMemo(
    () => buildGroups(library.catalog, library.academyFiles, library.academyLinks, query),
    [library.catalog, library.academyFiles, library.academyLinks, query],
  )
  const studiedCount = library.catalog.filter((course) => noteFor(library.academyNotes, course)?.studied).length

  return (
    <div className="view">
      <p className="kicker">The Academy</p>
      <h1>Maison Biscayne Beauty Academy</h1>
      <p className="lede">
        Course notes are coming. The shelf is ready for your files and for the notes you write beside each course.
      </p>
      <p className="account">
        {studiedCount} of {library.catalog.length} courses marked studied
      </p>
      <label className="field">
        <span>Search courses and files</span>
        <input
          type="search"
          value={query}
          placeholder="Search titles"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <button className="btn btn-primary" type="button" onClick={() => setAdding((open) => !open)}>
        Add materials
      </button>
      {adding ? (
        <UploadPanel
          catalog={library.catalog}
          signedIn={library.signedIn}
          onClose={() => setAdding(false)}
          onDone={(nextMessage, nextError) => {
            setMessage(nextMessage)
            setError(nextError)
          }}
        />
      ) : null}
      {message ? <p className="form-note">{message}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      {library.academyFiles.length === 0 ? (
        <p className="coming">No files yet. Upload them when you want them on this phone. They stay in your private library.</p>
      ) : null}
      {groups.length === 0 ? <p className="empty">Nothing in the library matches.</p> : null}
      {groups.map((group) => {
        const studied = group.courses.filter((course) => noteFor(library.academyNotes, groupCourse(group, course))?.studied).length
        return (
          <section key={group.category} className="category">
            <header>
              <h2>{group.category}</h2>
              <p>
                {studied} of {group.courses.length} studied
              </p>
            </header>
            {group.courses.map((course) => (
              <CourseBlock
                key={course.course}
                category={group.category}
                course={course.course}
                files={course.files}
                links={course.links}
                query={query}
              />
            ))}
          </section>
        )
      })}
    </div>
  )
}

function groupCourse(group: Group, course: Group['courses'][number]): CatalogCourse {
  return { category: group.category, category_sort: group.sort, course: course.course, course_sort: course.sort }
}

function CourseBlock({
  category,
  course,
  files,
  links,
  query,
}: {
  category: string
  course: string
  files: AcademyFile[]
  links: AcademyLink[]
  query: string
}) {
  const library = useLibrary()
  const existing = library.academyNotes.find((note) => note.category === category && note.course === course)
  const [draft, setDraft] = useState(existing?.body_md ?? '')
  const [preview, setPreview] = useState(false)
  const [openError, setOpenError] = useState<string | null>(null)
  const studied = existing?.studied ?? false
  const needle = query.trim().toLowerCase()
  const courseMatches = !needle || course.toLowerCase().includes(needle) || category.toLowerCase().includes(needle)
  const visibleFiles = courseMatches ? files : files.filter((file) => file.title.toLowerCase().includes(needle))

  function save(nextStudied = studied, body = draft) {
    const row: AcademyNote = existing
      ? { ...existing, studied: nextStudied, body_md: body }
      : { ...blankAcademyNote(library.userId, category, course), studied: nextStudied, body_md: body }
    library.saveAcademyNote(row)
  }

  return (
    <article className="course card">
      <div className="course-head">
        <h3>
          <Mark text={course} query={query} />
        </h3>
        <label className="studied">
          <input
            type="checkbox"
            checked={studied}
            onChange={(event) => save(event.target.checked)}
          />
          <Ring value={studied ? 1 : 0} />
          <span>Studied</span>
        </label>
      </div>
      {visibleFiles.length === 0 ? <p className="empty">No files yet.</p> : null}
      <ul className="file-list">
        {visibleFiles.map((file) => (
          <li key={file.id}>
            <button
              type="button"
              onClick={() => {
                setOpenError(null)
                void library.openAcademyFile(file).then((result) => {
                  if ('error' in result) {
                    setOpenError(result.error)
                    return
                  }
                  const anchor = document.createElement('a')
                  anchor.href = result.url
                  anchor.target = '_blank'
                  anchor.rel = 'noopener'
                  if (result.mode === 'download') anchor.download = file.title
                  anchor.click()
                })
              }}
            >
              <span className="kicker">{isPdf(file) ? 'Open PDF' : isPptx(file) ? 'Download slides' : 'Download'}</span>
              <strong>
                <Mark text={file.title} query={query} />
              </strong>
              <small>{formatBytes(file.size_bytes)}</small>
            </button>
            <button
              className="text-btn"
              type="button"
              onClick={() => {
                if (window.confirm(`Remove ${file.title} from your library?`)) {
                  void library.removeAcademyFile(file).catch((reason: unknown) => {
                    setOpenError(reason instanceof Error ? reason.message : 'Could not remove that file.')
                  })
                }
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {openError ? <p className="form-error">{openError}</p> : null}
      {links.length > 0 ? (
        <section className="video-block" aria-label="Videos and lessons">
          <h4>Videos &amp; lessons</h4>
          <ul className="link-list">
            {links.map((link) => (
              <li key={link.id}>
                <span className="link-title">{link.title}</span>
                <a className="watch-btn" href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.kind === 'video' ? 'Watch' : 'Open'}
                </a>
              </li>
            ))}
          </ul>
          <p className="account">Videos play in your school portal — sign in there once.</p>
        </section>
      ) : null}
      <details>
        <summary>Notes</summary>
        <div className="mode-switch">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>
            Write
          </button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>
            Preview
          </button>
        </div>
        {preview ? (
          <div className="markdown">
            <ReactMarkdown>{draft || '_Nothing written yet._'}</ReactMarkdown>
          </div>
        ) : (
          <textarea
            rows={6}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => save(studied, draft)}
          />
        )}
        <button className="btn btn-ghost" type="button" onClick={() => save(studied, draft)}>
          Save notes
        </button>
      </details>
    </article>
  )
}

function UploadPanel({
  catalog,
  signedIn,
  onClose,
  onDone,
}: {
  catalog: CatalogCourse[]
  signedIn: boolean
  onClose: () => void
  onDone: (message: string | null, error: string | null) => void
}) {
  const library = useLibrary()
  const [key, setKey] = useState(catalog[0] ? catalogKey(catalog[0]) : '')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const categories = [...new Set(catalog.map((course) => course.category))]

  if (!signedIn) {
    return (
      <div className="card">
        <p>Sign in to upload materials. Files stay in your private library.</p>
        <button className="btn btn-ghost" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    )
  }

  return (
    <form
      className="card stack"
      onSubmit={(event) => {
        event.preventDefault()
        const input = event.currentTarget.elements.namedItem('materials')
        const files = input instanceof HTMLInputElement && input.files ? [...input.files] : []
        const course = catalog.find((item) => catalogKey(item) === key)
        if (!course) {
          onDone(null, 'Choose a course.')
          return
        }
        if (files.length === 0) {
          onDone(null, 'Choose at least one file.')
          return
        }
        setBusy(true)
        void library.uploadAcademyFiles(course, files, setProgress).then((result) => {
          setBusy(false)
          setProgress('')
          onDone(
            result.ok.length ? `Uploaded ${result.ok.length} file${result.ok.length === 1 ? '' : 's'}.` : null,
            result.errors.length ? result.errors.join(' ') : null,
          )
          if (result.errors.length === 0) onClose()
        })
      }}
    >
      <label className="field">
        <span>Course</span>
        <select value={key} onChange={(event) => setKey(event.target.value)}>
          {categories.map((category) => (
            <optgroup key={category} label={category}>
              {catalog
                .filter((course) => course.category === category)
                .map((course) => (
                  <option key={catalogKey(course)} value={catalogKey(course)}>
                    {course.course}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Files</span>
        <input name="materials" type="file" multiple accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" />
      </label>
      <p className="account">Up to 50 MB each. PDFs open in the browser. Presentations download.</p>
      {progress ? <p className="form-note">{progress}</p> : null}
      <div className="button-row">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Uploading' : 'Upload'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  )
}

function buildGroups(catalog: CatalogCourse[], files: AcademyFile[], links: AcademyLink[], query: string): Group[] {
  const needle = query.trim().toLowerCase()
  const map = new Map<string, Group>()
  for (const course of catalog) {
    const group = map.get(course.category) ?? { category: course.category, sort: course.category_sort, courses: [] }
    group.courses.push({ course: course.course, sort: course.course_sort, files: [], links: [] })
    map.set(course.category, group)
  }
  for (const file of files) {
    let group = map.get(file.category)
    if (!group) {
      group = { category: file.category, sort: 999, courses: [] }
      map.set(file.category, group)
    }
    let course = group.courses.find((item) => item.course === file.course)
    if (!course) {
      course = { course: file.course, sort: 999, files: [], links: [] }
      group.courses.push(course)
    }
    course.files.push(file)
  }
  for (const link of links) {
    const course = map.get(link.category)?.courses.find((item) => item.course === link.course)
    if (course) course.links.push(link)
  }
  const groups = [...map.values()]
    .map((group) => ({
      ...group,
      courses: group.courses
        .map((course) => ({ ...course, files: [...course.files].sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title)),
          links: [...course.links].sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title)),
        }))
        .sort((a, b) => a.sort - b.sort || a.course.localeCompare(b.course)),
    }))
    .sort((a, b) => a.sort - b.sort || a.category.localeCompare(b.category))
  if (!needle) return groups
  return groups
    .map((group) => ({
      ...group,
      courses: group.courses.filter((course) => {
        if (group.category.toLowerCase().includes(needle) || course.course.toLowerCase().includes(needle)) return true
        return (
          course.files.some((file) => file.title.toLowerCase().includes(needle)) ||
          course.links.some((link) => link.title.toLowerCase().includes(needle))
        )
      }),
    }))
    .filter((group) => group.courses.length > 0)
}

function noteFor(notes: AcademyNote[], course: CatalogCourse | undefined): AcademyNote | undefined {
  if (!course) return undefined
  return notes.find((note) => note.category === course.category && note.course === course.course)
}

function Mark({ text, query }: { text: string; query: string }) {
  const needle = query.trim()
  if (!needle) return <>{text}</>
  const index = text.toLowerCase().indexOf(needle.toLowerCase())
  if (index < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  )
}
