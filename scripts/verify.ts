import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CATALOG } from '../src/lib/catalog.ts'
import { tripMath } from '../src/lib/money.ts'
import { academyObjectPath, fileTooLarge, MAX_UPLOAD_BYTES } from '../src/lib/paths.ts'
import { greeting } from '../src/lib/greeting.ts'
import { VETTING_CHECKS } from '../src/lib/vettingCopy.ts'
import { parseCondensed, parseMaster, reconstructGuide } from '../src/content/parseGuide.ts'
import { dossierPoints, grades, priceLines, regulatoryLines, requireLine } from '../src/content/reference.ts'

const root = new URL('..', import.meta.url).pathname
const master = readFileSync(join(root, 'src/content/master.txt'), 'utf8')
const condensed = readFileSync(join(root, 'src/content/condensed.txt'), 'utf8')
const sql = readFileSync(join(root, 'supabase/migrations/20261215160000_miami_glam_guru.sql'), 'utf8')

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

const masterDoc = parseMaster(master)
assert(reconstructGuide(masterDoc) === master, 'Master guide does not round-trip.')
assert(masterDoc.sections.length === 26, 'Expected 26 master sections.')
const condensedDoc = parseCondensed(condensed)
assert(reconstructGuide(condensedDoc) === condensed, 'Condensed guide does not round-trip.')
assert(grades(master).map((grade) => grade.grade).join('') === 'ABCDF', 'Evidence grades drifted.')
assert(regulatoryLines(master).length === 4, 'Regulatory definitions drifted.')
assert(priceLines(master).length === 2, 'Price label lines drifted.')
assert(dossierPoints(master).length === 8, 'Dossier points drifted.')
requireLine(master, 'Priority:')
requireLine(master, 'Total Trip Cost =')
requireLine(master, 'Treat social media')
requireLine(master, 'Never guarantee that a provider is safe.')

for (const check of VETTING_CHECKS) {
  if (check.phrase) assert(master.includes(check.phrase), `Missing vetting phrase: ${check.phrase}`)
}

assert(CATALOG.length === 27, `Expected 27 course titles, found ${CATALOG.length}.`)
for (const course of CATALOG) {
  const literal = `'${course.course.replaceAll("'", "''")}'`
  assert(sql.includes(literal), `SQL is missing ${course.course}`)
  assert(sql.includes(`'${course.category.replaceAll("'", "''")}'`), `SQL is missing ${course.category}`)
}

for (const token of [
  'enable row level security',
  'academy_objects_select',
  'academy_objects_insert',
  'academy_objects_update',
  'academy_objects_delete',
  "(storage.foldername(name))[1] = (select auth.uid())::text",
  '52428800',
  "values ('academy', 'academy', false)",
  'grant select on table public.academy_catalog to authenticated',
]) {
  assert(sql.includes(token), `SQL is missing ${token}`)
}

const sample = tripMath({
  procedure_cost: 100,
  anesthesia: 100,
  facility: 100,
  labs: 100,
  supplies: 100,
  travel: 100,
  companion: 100,
  recovery_housing: 100,
  contingency_pct: 20,
})
assert(sample.subtotal === 800 && sample.contingency === 160 && sample.total === 960, 'Trip math is wrong.')
assert(fileTooLarge(MAX_UPLOAD_BYTES) === false, '50 MB should be allowed.')
assert(fileTooLarge(MAX_UPLOAD_BYTES + 1) === true, 'Over 50 MB should be refused.')

const userId = '11111111-1111-4111-8111-111111111111'
const path = academyObjectPath(userId, "Wood's Lamp", 'Science/anatomy notes.pdf', '22222222-2222-4222-8222-222222222222')
assert(path.split('/').length === 3 && path.startsWith(`${userId}/`), 'Academy path is not private to the user.')
assert(!path.includes('..'), 'Academy path must not climb directories.')

assert(greeting(new Date('2026-12-15T08:00:00')) === 'Good morning', 'Morning greeting')
assert(greeting(new Date('2026-12-15T15:00:00')) === 'Good afternoon', 'Afternoon greeting')
assert(greeting(new Date('2026-12-15T20:00:00')) === 'Good evening', 'Evening greeting')

function walk(dir: string) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.git') continue
    const full = join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) walk(full)
    else if (/\.(pdf|pptx?|key)$/i.test(entry)) throw new Error(`Course file must not be committed: ${full}`)
  }
}
walk(root)

console.log('Verified guide text, course titles, budget math, and private file paths.')
