/**
 * Extracts plain text from a Word .docx file, entirely in the browser.
 *
 * A .docx is a zip; the body lives in `word/document.xml`. We walk its tags
 * with a small tokenizer rather than a DOM so the same code runs in tests
 * (Node has no DOMParser) and never builds a large DOM for big documents.
 *
 * Kept: paragraphs, line breaks, tabs, list bullets, table cells (one per
 * line). Dropped on purpose: formatting, images, headers/footers, comments,
 * deleted tracked changes (`w:delText`) and field codes (`w:instrText`).
 */
const MAX_XML_BYTES = 25 * 1024 * 1024
const PARTS = ['word/document.xml', 'word/styles.xml', 'word/numbering.xml']

export class DocxError extends Error {}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

const TAG = /<(\/?)([\w:]+)([^>]*?)(\/?)>|([^<]+)/g
const attr = (attrs: string, name: string): string | undefined => new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1]

interface NumRef {
  numId?: string
  ilvl?: number
}

/** Paragraph styles that carry list numbering (e.g. Word's "List Bullet", LibreOffice's headings). */
export function parseStyleNumbering(stylesXml: string): Map<string, NumRef> {
  const out = new Map<string, NumRef>()
  let current: string | null = null
  for (const m of stylesXml.matchAll(/<(\/?)(w:style|w:numId|w:ilvl)\b([^>]*?)\/?>/g)) {
    const [, closing, name, attrs] = m
    if (name === 'w:style') current = closing ? null : (attr(attrs, 'w:styleId') ?? null)
    else if (current && !closing) {
      const ref = out.get(current) ?? {}
      if (name === 'w:numId') ref.numId = attr(attrs, 'w:val')
      else ref.ilvl = Number(attr(attrs, 'w:val') ?? 0)
      out.set(current, ref)
    }
  }
  return out
}

export interface Numbering {
  /** numFmt ("bullet", "decimal", "none", …) and start value for a list level. */
  level(numId: string, ilvl: number): { format: string; start: number } | undefined
}

/** Reads `word/numbering.xml`: which list definition each numId uses, and each level's format. */
export function parseNumbering(numberingXml: string): Numbering {
  const levels = new Map<string, { format: string; start: number }>() // "abstractId:ilvl"
  const numToAbstract = new Map<string, string>()
  let abstractId: string | null = null
  let ilvl = 0
  let numId: string | null = null
  for (const m of numberingXml.matchAll(/<(\/?)(w:abstractNum|w:lvl|w:numFmt|w:start|w:num|w:abstractNumId)\b([^>]*?)\/?>/g)) {
    const [, closing, name, attrs] = m
    if (closing) {
      if (name === 'w:abstractNum') abstractId = null
      if (name === 'w:num') numId = null
      continue
    }
    const key = `${abstractId}:${ilvl}`
    switch (name) {
      case 'w:abstractNum':
        abstractId = attr(attrs, 'w:abstractNumId') ?? null
        break
      case 'w:lvl':
        ilvl = Number(attr(attrs, 'w:ilvl') ?? 0)
        if (abstractId !== null) levels.set(`${abstractId}:${ilvl}`, { format: 'decimal', start: 1 })
        break
      case 'w:numFmt':
        if (abstractId !== null && levels.has(key)) levels.get(key)!.format = attr(attrs, 'w:val') ?? 'decimal'
        break
      case 'w:start':
        if (abstractId !== null && levels.has(key)) levels.get(key)!.start = Number(attr(attrs, 'w:val') ?? 1)
        break
      case 'w:num':
        numId = attr(attrs, 'w:numId') ?? null
        break
      case 'w:abstractNumId':
        if (numId !== null) numToAbstract.set(numId, attr(attrs, 'w:val') ?? '')
        break
    }
  }
  return {
    level: (id, lvl) => {
      const abs = numToAbstract.get(id)
      return abs === undefined ? undefined : levels.get(`${abs}:${lvl}`)
    },
  }
}

export interface DocxContext {
  styles?: Map<string, NumRef>
  numbering?: Numbering
}

/** Turns list levels into a prefix: "• " for bullets, "1. " for numbered lists, nothing for "none". */
function listMarkers(ctx: DocxContext) {
  const counters = new Map<string, number>()
  return (ref: NumRef): string => {
    if (!ref.numId || ref.numId === '0') return '' // numId 0 means "no numbering"
    const ilvl = ref.ilvl ?? 0
    const level = ctx.numbering?.level(ref.numId, ilvl)
    const format = level?.format ?? 'bullet' // no numbering.xml: assume a plain bullet
    if (format === 'none') return ''
    const indent = '  '.repeat(Math.min(ilvl, 6))
    if (format === 'bullet') return `${indent}• `
    // Numbered: count per list and level; a new item resets the deeper levels.
    const key = `${ref.numId}:${ilvl}`
    const n = (counters.get(key) ?? (level?.start ?? 1) - 1) + 1
    counters.set(key, n)
    for (const k of [...counters.keys()]) {
      const [id, lvl] = k.split(':')
      if (id === ref.numId && Number(lvl) > ilvl) counters.delete(k)
    }
    return `${indent}${n}. `
  }
}

/** Converts the XML of `word/document.xml` to text, one line per paragraph. */
export function documentXmlToText(xml: string, ctx: DocxContext = {}): string {
  const marker = listMarkers(ctx)
  const paragraphs: string[] = []
  let current: string[] | null = null
  let direct: NumRef = {}
  let style: string | undefined
  let inNumPr = false
  let inText = false
  for (const m of xml.matchAll(TAG)) {
    const [, closing, name, attrs, selfClosing, text] = m
    if (text !== undefined) {
      if (inText && current) current.push(decodeEntities(text))
      continue
    }
    switch (name) {
      case 'w:p':
        if (closing) {
          if (current) {
            const fromStyle = style ? ctx.styles?.get(style) : undefined
            const ref: NumRef = {
              numId: direct.numId ?? fromStyle?.numId,
              ilvl: direct.ilvl ?? fromStyle?.ilvl,
            }
            paragraphs.push(marker(ref) + current.join(''))
          }
          current = null
        } else if (selfClosing) {
          paragraphs.push('')
        } else {
          current = []
          direct = {}
          style = undefined
        }
        break
      case 'w:t':
        inText = !closing && !selfClosing
        break
      case 'w:tab':
        // A <w:tab> inside <w:tabs> is a tab-stop definition, not a tab character.
        if (current && !closing && !/w:pos=/.test(attrs)) current.push('\t')
        break
      case 'w:br':
      case 'w:cr':
        if (current && !closing) current.push('\n')
        break
      case 'w:noBreakHyphen':
        if (current && !closing) current.push('-')
        break
      case 'w:pStyle':
        style = attr(attrs, 'w:val')
        break
      case 'w:numPr':
        inNumPr = !closing && !selfClosing
        break
      case 'w:numId':
        if (inNumPr) direct.numId = attr(attrs, 'w:val')
        break
      case 'w:ilvl':
        if (inNumPr) direct.ilvl = Number(attr(attrs, 'w:val') ?? 0)
        break
    }
  }
  // Trim trailing empty paragraphs Word likes to leave at the end.
  while (paragraphs.length && paragraphs[paragraphs.length - 1].trim() === '') paragraphs.pop()
  return paragraphs.join('\n')
}

export async function docxToText(bytes: Uint8Array): Promise<string> {
  const { unzipSync, strFromU8 } = await import('fflate')
  let files: Record<string, Uint8Array>
  try {
    // Only inflate the one entry we need, and refuse absurd sizes (zip bombs).
    files = unzipSync(bytes, {
      filter: (f) => PARTS.includes(f.name) && f.originalSize <= MAX_XML_BYTES,
    })
  } catch {
    throw new DocxError('not a zip')
  }
  const xml = files['word/document.xml']
  if (!xml) throw new DocxError('no document body')
  const styles = files['word/styles.xml']
  const numbering = files['word/numbering.xml']
  return documentXmlToText(strFromU8(xml), {
    styles: styles ? parseStyleNumbering(strFromU8(styles)) : undefined,
    numbering: numbering ? parseNumbering(strFromU8(numbering)) : undefined,
  })
}
