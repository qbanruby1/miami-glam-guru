export type GuideSection = {
  id: string
  heading: string
  body: string
}

export type GuideDoc = {
  intro: string
  sections: GuideSection[]
}

const MASTER_HEADING = /^(\d{1,2})\. ([A-Z0-9][A-Z0-9 &/',.\-]*)$/
const CONDENSED_HEADING = /^[A-Z][A-Z0-9 ,&'/\-]+$/

export function parseMaster(text: string): GuideDoc {
  const marker = '1. IDENTITY & MISSION'
  const first = text.indexOf(marker)
  const second = first < 0 ? -1 : text.indexOf(marker, first + marker.length)
  if (second < 0) throw new Error('Master instructions are missing the section body.')
  const intro = text.slice(0, second)
  const rest = text.slice(second)
  const heads: { index: number; heading: string; num: string }[] = []
  for (const match of rest.matchAll(new RegExp(MASTER_HEADING.source, 'gm'))) {
    if (match.index === undefined) continue
    heads.push({ index: match.index, heading: match[0], num: match[1] ?? '' })
  }
  if (heads.length !== 26) throw new Error(`Expected 26 sections, found ${heads.length}`)
  return { intro, sections: sliceSections(rest, heads) }
}

export function parseCondensed(text: string): GuideDoc {
  const heads: { index: number; heading: string; num: string }[] = []
  for (const match of text.matchAll(new RegExp(CONDENSED_HEADING.source, 'gm'))) {
    if (match.index === undefined) continue
    heads.push({ index: match.index, heading: match[0], num: String(heads.length + 1) })
  }
  if (heads.length !== 12) throw new Error(`Expected 12 condensed sections, found ${heads.length}`)
  const intro = text.slice(0, heads[0]?.index ?? 0)
  return { intro, sections: sliceSections(text, heads) }
}

function sliceSections(
  text: string,
  heads: { index: number; heading: string; num: string }[],
): GuideSection[] {
  return heads.map((head, index) => {
    const contentStart = head.index + head.heading.length
    const contentEnd = index + 1 < heads.length ? heads[index + 1].index : text.length
    return {
      id: head.num,
      heading: head.heading,
      body: text.slice(contentStart, contentEnd),
    }
  })
}

export function reconstructGuide(doc: GuideDoc): string {
  return doc.intro + doc.sections.map((section) => section.heading + section.body).join('')
}

export function displayBody(body: string): string {
  return body.replace(/^\n/, '')
}
