/**
 * Rebuilds plain text from the positioned text pieces a PDF contains.
 *
 * A PDF has no paragraphs, only strings drawn at x/y positions. Each string
 * keeps its own characters in logical order, but the pieces of a line come in
 * whatever order the writer chose, and English words or numbers inside Hebrew
 * are separate pieces. This module groups pieces into lines, puts each line
 * back into reading order, and joins wrapped lines into paragraphs.
 * It has no dependency on pdf.js so it can be unit-tested directly.
 */

export interface PdfTextItem {
  str: string
  /** Left edge, in PDF units (origin bottom-left). */
  x: number
  /** Baseline. Larger y is higher on the page. */
  y: number
  w: number
  /** Font size (approximately). */
  h: number
}

const RTL_CHAR = /[֐-ࣿיִ-﷿ﹰ-﻿]/g
const LTR_CHAR = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/g
const LTR_RUN_ITEM = /[A-Za-z0-9À-ɏͰ-ӿ]/
/** Private-use characters: symbol-font glyphs (bullets, ticks) with no real Unicode meaning. */
const PRIVATE_USE = /[-]/g
const BULLET_START = /^[•◦▪▫●○■□‣⁃-]\s*/
const LIST_START = /^(?:• |\(?\d{1,3}[.)] |\(?[a-zA-Zא-ת][.)] )/

interface Line {
  y: number
  h: number
  items: PdfTextItem[]
  left: number
  right: number
  /** Direction guessed from the letters alone. */
  rtlByLetters: boolean
  /** Direction implied by alignment: flush with only one margin. Null when unclear. */
  rtlByAlignment: boolean | null
}

const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0
const hasText = (i: PdfTextItem) => i.str.replace(PRIVATE_USE, '•').trim() !== ''

function groupLines(items: PdfTextItem[]): PdfTextItem[][] {
  // Empty strings with a width are glyphs without Unicode (usually bullets); keep those.
  const sorted = items.filter((i) => hasText(i) || (i.str === '' && i.w > 0 && i.h > 0)).sort((a, b) => b.y - a.y)
  const lines: PdfTextItem[][] = []
  let current: PdfTextItem[] = []
  let lineY = Number.NaN
  for (const item of sorted) {
    if (current.length > 0 && Math.abs(item.y - lineY) <= Math.max(2, item.h * 0.45)) {
      current.push(item)
    } else {
      if (current.length > 0) lines.push(current)
      current = [item]
      lineY = item.y
    }
  }
  if (current.length > 0) lines.push(current)
  return lines
}

/** Horizontal distance between two pieces (0 or negative when touching / overlapping). */
const gapBetween = (a: PdfTextItem, b: PdfTextItem) => Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w)

const isLtrRunItem = (item: PdfTextItem) => hasText(item) && count(item.str, RTL_CHAR) === 0 && LTR_RUN_ITEM.test(item.str)

/** A punctuation-only piece between two English pieces belongs to their run. */
function isInnerNeutral(ordered: PdfTextItem[], k: number): boolean {
  const item = ordered[k]
  if (count(item.str, RTL_CHAR) > 0 || LTR_RUN_ITEM.test(item.str)) return false
  const next = ordered[k + 1]
  return next !== undefined && isLtrRunItem(next)
}

/** The pieces of one line in reading order. */
function readingOrder(items: PdfTextItem[], rtl: boolean): PdfTextItem[] {
  const visual = [...items].sort((a, b) => a.x - b.x)
  if (!rtl) return visual
  const ordered = visual.reverse()
  // Runs of English / numbers inside a right-to-left line read left to right: flip them back.
  for (let i = 0; i < ordered.length; ) {
    if (!isLtrRunItem(ordered[i])) {
      i++
      continue
    }
    let j = i
    while (j + 1 < ordered.length && (isLtrRunItem(ordered[j + 1]) || isInnerNeutral(ordered, j + 1))) j++
    ordered.splice(i, j - i + 1, ...ordered.slice(i, j + 1).reverse())
    i = j + 1
  }
  return ordered
}

/** Concatenates a line's pieces, adding spaces where the pieces are visibly apart. */
function lineText(items: PdfTextItem[], rtl: boolean): string {
  const ordered = readingOrder(items, rtl)
  const parts: string[] = []
  let prev: PdfTextItem | null = null
  ordered.forEach((item, index) => {
    if (!hasText(item)) {
      if (index === 0) parts.push('• ') // an unmapped glyph opening the line: a bullet
      return
    }
    let piece = item.str
    if (prev) {
      const last = parts[parts.length - 1] ?? ''
      const apart = gapBetween(prev, item) > Math.min(prev.h, item.h) * 0.15
      if (apart && !/\s$/.test(last) && !/^\s/.test(piece)) parts.push(' ')
      if (!apart && /\s$/.test(last)) piece = piece.replace(/^\s+/, '')
    }
    parts.push(piece)
    prev = item
  })
  let text = parts.join('').replace(/\s+/g, ' ').trim()
  if (BULLET_START.test(text)) text = '• ' + text.replace(BULLET_START, '')
  return text.replace(PRIVATE_USE, '').trim()
}

function buildLine(items: PdfTextItem[]): Line | null {
  const textual = items.filter(hasText)
  if (textual.length === 0) return null
  const letters = textual.map((i) => i.str).join('')
  return {
    y: items[0].y,
    h: Math.max(...textual.map((i) => i.h)),
    items,
    left: Math.min(...items.map((i) => i.x)),
    right: Math.max(...items.map((i) => i.x + i.w)),
    rtlByLetters: count(letters, RTL_CHAR) > count(letters, LTR_CHAR),
    rtlByAlignment: null,
  }
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const s = [...values].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/** Joins a line onto the paragraph so far, undoing end-of-line hyphenation. */
function append(paragraph: string, line: string): string {
  if (/[A-Za-z]-$/.test(paragraph) && /^[a-z]/.test(line)) return paragraph.slice(0, -1) + line
  return paragraph + ' ' + line
}

/**
 * Turns the text pieces of each page into plain text with one line per
 * paragraph, which is what the text box expects.
 */
export function pdfItemsToText(pages: PdfTextItem[][]): string {
  const paragraphs: Line[][] = []
  let current: Line[] | null = null
  let fullWidth = 1

  for (const pageItems of pages) {
    const lines = groupLines(pageItems)
      .map(buildLine)
      .filter((l): l is Line => l !== null)
    if (lines.length === 0) continue

    const textLeft = Math.min(...lines.map((l) => l.left))
    const textRight = Math.max(...lines.map((l) => l.right))
    fullWidth = Math.max(1, textRight - textLeft)
    const slack = fullWidth * 0.02
    for (const line of lines) {
      const flushLeft = line.left - textLeft < slack
      const flushRight = textRight - line.right < slack
      if (flushLeft !== flushRight) line.rtlByAlignment = flushRight
    }
    const pitch = median(lines.slice(1).map((l, i) => lines[i].y - l.y).filter((d) => d > 0)) || lines[0].h * 1.3

    lines.forEach((line, index) => {
      const prev = current?.[current.length - 1]
      let breakBefore = !prev
      if (prev) {
        const gap = index > 0 ? prev.y - line.y : pitch // across a page break, judge by the other signals
        const prevShort = prev.right - prev.left < fullWidth * 0.75
        const sizeChanged = Math.abs(prev.h - line.h) > Math.min(prev.h, line.h) * 0.15
        const startsList = LIST_START.test(lineText(line.items, line.rtlByLetters))
        breakBefore = gap > pitch * 1.35 || prevShort || sizeChanged || startsList
      }
      if (breakBefore || !current) {
        current = [line]
        paragraphs.push(current)
      } else {
        current.push(line)
      }
    })
  }

  return paragraphs
    .map((lines) => {
      // A paragraph's direction shows in how its last line is aligned (the others usually span the full width).
      const last = lines[lines.length - 1]
      const rtl =
        last.rtlByAlignment ??
        lines.find((l) => l.rtlByAlignment !== null)?.rtlByAlignment ??
        lines.filter((l) => l.rtlByLetters).length * 2 >= lines.length
      return lines.map((l) => lineText(l.items, rtl)).reduce(append)
    })
    .filter((p) => p !== '')
    .join('\n')
}
