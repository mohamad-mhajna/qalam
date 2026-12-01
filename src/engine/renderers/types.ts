import type { GlyphSource } from '../../fonts/types'
import type { Script } from '../script'

/** The smallest thing that gets its own rotation/wobble/size jitter. */
export interface Segment {
  text: string
  /** Offset of `text` within the run, in UTF-16 code units. */
  offset: number
  /** Natural advance width at `sizePx`, kerning with the previous segment included. */
  advance: number
}

/**
 * Per-script strategy. The layout engine hands a renderer one *run* — a stretch
 * of text inside a single word that shares a script and bidi level — and the
 * renderer decides how to cut it into independently jittered segments.
 *
 * - Latin / Hebrew: one segment per grapheme (letters wobble individually).
 * - Arabic (next release): segments must never split a joined word, so the
 *   renderer returns whole words — or, when the glyph source can't shape text
 *   (custom handwriting), it picks contextual letter forms itself.
 */
export interface ScriptRenderer {
  readonly script: Script
  segment(run: string, source: GlyphSource, sizePx: number): Segment[]
}
