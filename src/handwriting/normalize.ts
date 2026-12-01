import { scriptOf } from '../engine/script'
import { SIZE_REFERENCE, sitsOnBaseline } from './template/sheets'
import type { ScannedMetrics } from './types'

/**
 * Target sizes as a fraction of the em, matched to the bundled fonts so a
 * custom handwriting sits on the ruled line like they do.
 */
const HEBREW_BODY_EM = 0.5
const LATIN_X_HEIGHT_EM = 0.4
const CAPITAL_EM = 0.62

export interface NormalizedMetrics {
  variant: number
  widthEm: number
  heightEm: number
  baselineEm: number
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const s = values.slice().sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/**
 * Converts scanned glyphs (millimetres, relative to the printed guide) into
 * font-like units:
 *
 * - **Size:** everyone writes at a different size, so 1 em is derived from
 *   the median height of small letters (or capitals), not from the box —
 *   separately per script, because people write Hebrew letters and Latin
 *   lowercase at different heights. Digits and symbols follow Latin.
 * - **Baseline:** letters that sit on the line (a, n, מ…) use the bottom of
 *   their ink. Descenders and floating marks (g, ק, comma, dash…) use the
 *   printed guide, corrected by how far above/below it this person writes.
 * - **Variants:** repeated characters are numbered 0, 1, …
 */
export function normalizeGlyphs<T extends ScannedMetrics>(scanned: T[]): Array<T & NormalizedMetrics> {
  const heightsOf = (pred: (c: string) => boolean) => median(scanned.filter((g) => pred(g.char)).map((g) => g.heightMm))
  const hebrewBody = heightsOf((c) => SIZE_REFERENCE.has(c) && scriptOf(c) === 'hebrew')
  const latinX = heightsOf((c) => SIZE_REFERENCE.has(c) && scriptOf(c) === 'latin')
  const capitals = heightsOf((c) => /[A-Z0-9]/.test(c))

  const hebrewEm = hebrewBody && hebrewBody / HEBREW_BODY_EM
  const latinEm = (latinX && latinX / LATIN_X_HEIGHT_EM) || (capitals && capitals / CAPITAL_EM)
  const emFor = (char: string): number =>
    (scriptOf(char) === 'hebrew' ? hebrewEm || latinEm : latinEm || hebrewEm) || 10
  const guideOffset = median(scanned.filter((g) => sitsOnBaseline(g.char)).map((g) => g.bottomBelowGuideMm)) ?? 0

  const counts = new Map<string, number>()
  return scanned.map((g) => {
    const key = `${g.char}|${g.form ?? ''}`
    const variant = counts.get(key) ?? 0
    counts.set(key, variant + 1)
    const belowBaseline = sitsOnBaseline(g.char) ? 0 : g.bottomBelowGuideMm - guideOffset
    const emMm = emFor(g.char)
    return {
      ...g,
      variant,
      widthEm: g.widthMm / emMm,
      heightEm: g.heightMm / emMm,
      baselineEm: (g.heightMm - belowBaseline) / emMm,
    }
  })
}
