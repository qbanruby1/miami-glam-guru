export type Grade = {
  grade: string
  name: string
  definition: string
  line: string
}

export function requireLine(text: string, prefix: string): string {
  const lines = text.split('\n').filter((line) => line.startsWith(prefix))
  if (lines.length !== 1) {
    throw new Error(`Expected one line starting with "${prefix}", found ${lines.length}.`)
  }
  return lines[0] ?? ''
}

export function grades(text: string): Grade[] {
  const lines = text.split('\n').filter((line) => /^- Grade [A-F] \(/.test(line))
  if (lines.length !== 5) throw new Error(`Expected 5 evidence grades, found ${lines.length}.`)
  return lines.map((line) => {
    const trimmed = line.replace(/^- /, '')
    const match = /^Grade ([A-F]) \(([^)]+)\): (.+)$/.exec(trimmed)
    if (!match) throw new Error(`Could not read grade line: ${trimmed}`)
    return { grade: match[1] ?? '', name: match[2] ?? '', definition: match[3] ?? '', line: trimmed }
  })
}

export function regulatoryLines(text: string): string[] {
  const lines = text
    .split('\n')
    .filter(
      (line) =>
        line.startsWith('- FDA PMA') ||
        line.startsWith('- FDA 510') ||
        line.startsWith('- FDA Cosmetic') ||
        line.startsWith('- Off-Label Use'),
    )
    .map((line) => line.replace(/^- /, ''))
  if (lines.length !== 4) throw new Error(`Expected 4 regulatory lines, found ${lines.length}.`)
  return lines
}

export function priceLines(text: string): string[] {
  const lines = text
    .split('\n')
    .filter((line) => line.startsWith('- Label every price') || line.startsWith('- Use "verified"'))
    .map((line) => line.replace(/^- /, ''))
  if (lines.length !== 2) throw new Error(`Expected 2 price-label lines, found ${lines.length}.`)
  return lines
}

export function dossierPoints(text: string): string[] {
  const start = text.indexOf('Deliver an 8-Point Procedure Dossier covering:')
  const end = text.indexOf('Never diagnose, prescribe', start)
  if (start < 0 || end < 0) throw new Error('The 8-point dossier is missing from the instructions.')
  const lines = text
    .slice(start, end)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^\d+\. /.test(line))
  if (lines.length !== 8) throw new Error(`Expected 8 dossier points, found ${lines.length}.`)
  return lines
}

export function splitIntro(intro: string): { header: string; quick: string } {
  const quickAt = intro.indexOf('QUICK REFERENCE')
  if (quickAt < 0) return { header: intro, quick: '' }
  return { header: intro.slice(0, quickAt), quick: intro.slice(quickAt) }
}
