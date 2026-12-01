import type { GlyphSource } from '../fonts/types'
import { analyzeParagraph, mirror, reorderVisually } from './bidi'
import { pageGeometry, type PageGeometry } from './geometry'
import { NO_JITTER, pieceJitter, REALISM_LIMITS, type Jitter } from './realism'
import { rendererFor } from './renderers/registry'
import { dominantScript, resolveScripts, type Script } from './script'
import type { DocumentSettings } from './settings'

export type GlyphSourceLookup = (fontId: string) => GlyphSource

/** One independently jittered thing on the page: a letter, a joined word, or a space. */
export interface Piece {
  text: string
  script: Script
  /** Bidi embedding level; odd = drawn right-to-left. */
  level: number
  fontId: string
  isSpace: boolean
  /**
   * Draw with the canvas in RTL mode. Only for multi-character pieces at an odd
   * level (e.g. a joined Arabic word): single characters are already mirrored
   * and placed in visual order, and an RTL canvas would mirror brackets again.
   */
  drawRtl: boolean
  /** Width of the inked glyph(s), including size jitter. */
  glyphWidth: number
  /** Horizontal space consumed, including spacing jitter. */
  advance: number
  jitter: Jitter
}

export interface PlacedPiece extends Piece {
  /** Left edge in page pixels. */
  x: number
}

export interface LaidOutLine {
  /** Index of the ruled line on its page. */
  index: number
  baseline: number
  rtl: boolean
  pieces: PlacedPiece[]
}

export interface LaidOutPage {
  lines: LaidOutLine[]
}

export interface DocumentLayout {
  geometry: PageGeometry
  pages: LaidOutPage[]
  /** Direction of the first non-empty paragraph; decides which side the margin rule goes. */
  rtl: boolean
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const TAB_SPACES = 4
/** Narrowest gap between words, as a fraction of the (scaled) font size. */
export const MIN_WORD_GAP_EM = 0.5
/** How much the spacing slider can widen or narrow a word gap, at most. */
const WORD_GAP_VARIATION = 0.2

interface Token {
  pieces: Piece[]
  width: number
  isSpace: boolean
}

/**
 * Turns one paragraph into word and space tokens. Inside a word, consecutive
 * graphemes sharing a script and bidi level form a run, and each run is handed
 * to that script's renderer to be cut into pieces.
 */
export function itemizeParagraph(
  text: string,
  paragraphIndex: number,
  settings: DocumentSettings,
  fontSize: number,
  getSource: GlyphSourceLookup,
): { tokens: Token[]; rtl: boolean } {
  const { levels, baseLevel } = analyzeParagraph(text)
  const paragraphScript = dominantScript(text)

  // Script per UTF-16 code unit (resolveScripts works per code point).
  const codePoints = Array.from(text)
  const cpScripts = resolveScripts(codePoints, paragraphScript)
  const scriptAt: Script[] = []
  codePoints.forEach((cp, i) => {
    for (let k = 0; k < cp.length; k++) scriptAt.push(cpScripts[i])
  })

  const tokens: Token[] = []
  let word: Piece[] = []
  let runStart = -1
  let runEnd = -1
  let runScript: Script = paragraphScript
  let runLevel = 0

  const flushRun = () => {
    if (runStart < 0) return
    const fontId = settings.typography.fonts[runScript]
    const source = getSource(fontId)
    const size = fontSize * source.metrics.scale
    const runText = text.slice(runStart, runEnd)
    for (const seg of rendererFor(runScript).segment(runText, source, size)) {
      const offset = runStart + seg.offset
      const jitter = pieceJitter(settings.realism, paragraphIndex, offset)
      const rtl = runLevel % 2 === 1
      const single = seg.text.length === 1
      const glyphWidth = seg.advance * jitter.scale
      word.push({
        text: rtl && single ? mirror(seg.text) : seg.text,
        script: runScript,
        level: runLevel,
        fontId,
        isSpace: false,
        drawRtl: rtl && !single,
        glyphWidth,
        advance: Math.max(glyphWidth * 0.75, glyphWidth + jitter.spacing * fontSize),
        jitter,
      })
    }
    runStart = -1
  }

  const flushWord = () => {
    flushRun()
    if (word.length) tokens.push({ pieces: word, width: sum(word), isSpace: false })
    word = []
  }

  for (const { segment, index } of graphemes.segment(text)) {
    if (/^\s+$/u.test(segment)) {
      flushWord()
      const fontId = settings.typography.fonts[paragraphScript]
      const jitter = pieceJitter(settings.realism, paragraphIndex, index)
      const source = getSource(fontId)
      const size = fontSize * source.metrics.scale
      // Fonts' space glyphs are tuned for print and read as cramped in
      // handwriting, where words sit about a letter's width apart.
      const base = Math.max(source.measure(' ', size), size * MIN_WORD_GAP_EM)
      const count = segment === '\t' ? TAB_SPACES : 1
      const width = base * count * (1 + (jitter.spacing / REALISM_LIMITS.spacing) * WORD_GAP_VARIATION)
      const piece: Piece = {
        text: ' ',
        script: paragraphScript,
        level: levels[index],
        fontId,
        isSpace: true,
        drawRtl: false,
        glyphWidth: 0,
        advance: Math.max(base * (1 - WORD_GAP_VARIATION), width),
        jitter: NO_JITTER,
      }
      tokens.push({ pieces: [piece], width: piece.advance, isSpace: true })
      continue
    }
    const script = scriptAt[index]
    const level = levels[index]
    if (runStart >= 0 && (script !== runScript || level !== runLevel)) flushRun()
    if (runStart < 0) {
      runStart = index
      runScript = script
      runLevel = level
    }
    runEnd = index + segment.length
  }
  flushWord()
  return { tokens, rtl: baseLevel % 2 === 1 }
}

/** Greedy word wrap. Words wider than the line are broken between pieces. */
function wrap(tokens: Token[], maxWidth: number): Piece[][] {
  const lines: Piece[][] = []
  let line: Piece[] = []
  let width = 0
  const newLine = () => {
    lines.push(trimEnd(line))
    line = []
    width = 0
  }
  for (const token of tokens) {
    if (token.isSpace) {
      if (line.length === 0 && lines.length > 0) continue // no leading spaces on wrapped lines
      line.push(...token.pieces)
      width += token.width
      continue
    }
    if (width + token.width > maxWidth && trimEnd(line).length > 0) newLine()
    if (token.width <= maxWidth) {
      line.push(...token.pieces)
      width += token.width
      continue
    }
    for (const piece of token.pieces) {
      if (width + piece.advance > maxWidth && line.length > 0) newLine()
      line.push(piece)
      width += piece.advance
    }
  }
  lines.push(trimEnd(line))
  return lines
}

function trimEnd(pieces: Piece[]): Piece[] {
  let end = pieces.length
  while (end > 0 && pieces[end - 1].isSpace) end--
  return end === pieces.length ? pieces : pieces.slice(0, end)
}

function sum(pieces: Piece[]): number {
  return pieces.reduce((w, p) => w + p.advance, 0)
}

/** Full pipeline: paragraphs → bidi + itemize → wrap → visual order → pages. */
export function layoutDocument(text: string, settings: DocumentSettings, getSource: GlyphSourceLookup): DocumentLayout {
  const geometry = pageGeometry(settings.paper, settings.typography)
  const maxWidth = geometry.contentRight - geometry.contentLeft
  const paragraphs = text.replace(/\r\n?/g, '\n').split('\n')

  const pages: LaidOutPage[] = []
  let lineCount = 0
  let docRtl: boolean | null = null

  paragraphs.forEach((paragraph, p) => {
    const { tokens, rtl } = itemizeParagraph(paragraph, p, settings, geometry.fontSize, getSource)
    if (docRtl === null && tokens.some((t) => !t.isSpace)) docRtl = rtl
    for (const logical of wrap(tokens, maxWidth)) {
      const index = lineCount % geometry.linesPerPage
      if (index === 0) pages.push({ lines: [] })
      lineCount++

      const visual = reorderVisually(logical, (piece) => piece.level)
      const lineWidth = sum(visual)
      let x = rtl ? geometry.contentRight - lineWidth : geometry.contentLeft
      const placed = visual.map((piece) => {
        const out = { ...piece, x }
        x += piece.advance
        return out
      })
      pages[pages.length - 1].lines.push({
        index,
        baseline: geometry.firstRule + index * geometry.lineHeight - geometry.baselineLift,
        rtl,
        pieces: placed,
      })
    }
  })

  return { geometry, pages, rtl: docRtl ?? false }
}
