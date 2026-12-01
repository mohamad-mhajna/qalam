import type { Script } from '../engine/script'

/**
 * Something that can measure and draw text for the renderer.
 *
 * Today every source is a bundled OpenType font (`FontGlyphSource`). Phase 2
 * (custom handwriting from a scanned template) adds a source backed by the
 * user's own glyph images — the renderers only ever talk to this interface.
 */
export interface GlyphSource {
  readonly id: string
  /**
   * True when the source shapes text on its own (an OpenType font rendered by
   * the browser picks contextual forms, ligatures, mark positioning, …).
   * A bitmap glyph set returns false; the Arabic renderer will then select
   * isolated/initial/medial/final forms itself.
   */
  readonly shapesText: boolean
  /** Visual normalisation so different fonts look the same size on the line. */
  readonly metrics: FontMetrics
  /** Advance width of `text` at `sizePx`. */
  measure(text: string, sizePx: number): number
  /**
   * Draws `text` with its left edge at `x` and alphabetic baseline at `y`.
   * `variant` (0..1, seeded) lets sources with several drawings of a letter
   * pick one; fonts ignore it.
   */
  draw(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, sizePx: number, variant?: number): void
}

export interface FontMetrics {
  /** Multiplier applied to the requested size (fonts differ wildly in x-height). */
  scale: number
  /** Baseline offset as a fraction of the font size; positive moves glyphs down. */
  baselineShift: number
}

/** Catalog entry for a bundled font — also the source of the README credits table. */
export interface FontDefinition {
  id: string
  /** CSS font-family name registered by the stylesheet. */
  family: string
  label: string
  /** Scripts this font is offered for. */
  scripts: Script[]
  weight: number
  metrics: FontMetrics
  credit: {
    designer: string
    license: 'OFL-1.1'
    url: string
  }
}
