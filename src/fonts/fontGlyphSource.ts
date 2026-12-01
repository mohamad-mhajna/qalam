import type { FontDefinition, FontMetrics, GlyphSource } from './types'

/** Measurements are taken once at this size and scaled linearly. */
const REFERENCE_SIZE = 100

type MeasureContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

let sharedContext: MeasureContext | null = null
function measureContext(): MeasureContext {
  if (!sharedContext) {
    sharedContext =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(1, 1).getContext('2d')!
        : document.createElement('canvas').getContext('2d')!
  }
  return sharedContext
}

/** A `GlyphSource` backed by a web font that the browser shapes and rasterises. */
export class FontGlyphSource implements GlyphSource {
  readonly shapesText = true
  readonly id: string
  readonly metrics: FontMetrics
  private readonly family: string
  private readonly weight: number
  private readonly cache = new Map<string, number>()
  private loadedChars = new Set<string>()

  constructor(def: FontDefinition) {
    this.id = def.id
    this.family = def.family
    this.weight = def.weight
    this.metrics = def.metrics
  }

  font(sizePx: number): string {
    return `${this.weight} ${sizePx}px "${this.family}"`
  }

  /**
   * Makes sure the font files covering `text` are downloaded. Fontsource splits
   * fonts by unicode-range, so we ask for exactly the characters we will draw.
   * Measurements taken before a subset arrived are stale, so the cache resets.
   * Resolves to `true` if anything new was loaded (callers should re-layout).
   */
  async ensureLoaded(text: string): Promise<boolean> {
    const missing = [...new Set(text)].filter((c) => !this.loadedChars.has(c))
    if (missing.length === 0) return false
    for (const c of missing) this.loadedChars.add(c)
    await document.fonts.load(this.font(REFERENCE_SIZE), missing.join(''))
    this.cache.clear()
    return true
  }

  measure(text: string, sizePx: number): number {
    let width = this.cache.get(text)
    if (width === undefined) {
      const ctx = measureContext()
      ctx.font = this.font(REFERENCE_SIZE)
      width = ctx.measureText(text).width
      this.cache.set(text, width)
    }
    return (width * sizePx) / REFERENCE_SIZE
  }

  draw(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, sizePx: number): void {
    ctx.font = this.font(sizePx)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(text, x, y)
  }
}
