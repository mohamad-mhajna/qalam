import type { FontMetrics, GlyphSource } from '../fonts/types'
import type { HandwritingGlyph } from './types'

/** Anything drawable that knows its size (ImageBitmap, canvas…). */
export type GlyphImage = CanvasImageSource & { width: number; height: number }

export interface LoadedGlyph {
  meta: Omit<HandwritingGlyph, 'png'>
  image: GlyphImage
}

const SPACE_EM = 0.32
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/**
 * A `GlyphSource` drawn from the user's own scanned letters.
 *
 * Glyph images are alpha masks, so they can be re-inked in any colour: each
 * glyph is tinted once per colour and cached. Characters the user didn't
 * write (niqqud, rare symbols…) are delegated to a fallback font, scaled so
 * the two blend in.
 */
export class HandwritingGlyphSource implements GlyphSource {
  readonly shapesText = false
  readonly metrics: FontMetrics = { scale: 1, baselineShift: 0 }
  readonly id: string
  private readonly spacingEm: number
  private readonly fallback: (char: string) => GlyphSource
  private readonly glyphs = new Map<string, LoadedGlyph[]>()
  private readonly tinted = new WeakMap<LoadedGlyph, Map<string, GlyphImage>>()

  constructor(id: string, spacingEm: number, glyphs: LoadedGlyph[], fallback: (char: string) => GlyphSource) {
    this.id = id
    this.spacingEm = spacingEm
    this.fallback = fallback
    for (const g of glyphs) {
      const key = g.meta.char
      const list = this.glyphs.get(key) ?? []
      list.push(g)
      this.glyphs.set(key, list)
    }
    for (const list of this.glyphs.values()) list.sort((a, b) => a.meta.variant - b.meta.variant)
  }

  has(char: string): boolean {
    return this.glyphs.has(char)
  }

  private advance(glyph: LoadedGlyph): number {
    return glyph.meta.widthEm + this.spacingEm
  }

  private pick(char: string, variant: number): LoadedGlyph | undefined {
    const list = this.glyphs.get(char)
    if (!list) return undefined
    return list[Math.min(list.length - 1, Math.floor(variant * list.length))]
  }

  private fallbackSize(source: GlyphSource, size: number): number {
    return size * source.metrics.scale
  }

  measure(text: string, sizePx: number): number {
    let width = 0
    for (const { segment } of graphemes.segment(text)) {
      if (segment === ' ') {
        width += SPACE_EM * sizePx
        continue
      }
      const glyph = this.pick(segment, 0)
      if (glyph) width += this.advance(glyph) * sizePx
      else {
        const fb = this.fallback(segment)
        width += fb.measure(segment, this.fallbackSize(fb, sizePx))
      }
    }
    return width
  }

  draw(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, sizePx: number, variant = 0): void {
    let cursor = x
    let k = 0
    for (const { segment } of graphemes.segment(text)) {
      if (segment === ' ') {
        cursor += SPACE_EM * sizePx
        continue
      }
      // Spread the choice across letters when a run is drawn in one call.
      const v = (variant + k++ * 0.618034) % 1
      const glyph = this.pick(segment, v)
      if (glyph) {
        const { widthEm, heightEm, baselineEm } = glyph.meta
        const image = this.tint(glyph, String(ctx.fillStyle))
        ctx.drawImage(
          image,
          cursor + (this.spacingEm / 2) * sizePx,
          y - baselineEm * sizePx,
          widthEm * sizePx,
          heightEm * sizePx,
        )
        cursor += this.advance(glyph) * sizePx
      } else {
        const fb = this.fallback(segment)
        const size = this.fallbackSize(fb, sizePx)
        fb.draw(ctx, segment, cursor, y + fb.metrics.baselineShift * size, size, v)
        cursor += fb.measure(segment, size)
      }
    }
  }

  /** Mask × colour, cached. `source-in` keeps the mask's alpha and replaces its colour. */
  private tint(glyph: LoadedGlyph, color: string): GlyphImage {
    let byColor = this.tinted.get(glyph)
    if (!byColor) this.tinted.set(glyph, (byColor = new Map()))
    let image = byColor.get(color)
    if (!image) {
      const canvas = document.createElement('canvas')
      canvas.width = glyph.image.width
      canvas.height = glyph.image.height
      const c = canvas.getContext('2d')!
      c.drawImage(glyph.image, 0, 0)
      c.globalCompositeOperation = 'source-in'
      c.fillStyle = color
      c.fillRect(0, 0, canvas.width, canvas.height)
      byColor.set(color, (image = canvas))
    }
    return image
  }
}
