import type { DocumentLayout, GlyphSourceLookup } from './layout'
import { drawPaper } from './paper'
import { lineDrift } from './realism'
import type { DocumentSettings } from './settings'

/**
 * Paints one page of a laid-out document. `scale` maps page pixels to canvas
 * pixels (devicePixelRatio for the preview, ~3 for print-quality export).
 */
export function drawPage(
  ctx: CanvasRenderingContext2D,
  doc: DocumentLayout,
  pageIndex: number,
  settings: DocumentSettings,
  getSource: GlyphSourceLookup,
  scale: number,
): void {
  const page = doc.pages[pageIndex]
  const g = doc.geometry
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  drawPaper(ctx, g, settings.paper, doc.rtl)
  if (!page) {
    ctx.restore()
    return
  }

  ctx.fillStyle = settings.ink.color
  for (const line of page.lines) {
    const drift = lineDrift(settings.realism, pageIndex, line.index)
    for (const piece of line.pieces) {
      if (piece.isSpace) continue
      const source = getSource(piece.fontId)
      const { jitter } = piece
      const size = g.fontSize * source.metrics.scale * jitter.scale
      const cx = piece.x + piece.glyphWidth / 2
      const y = line.baseline + (drift(cx, g.fontSize) + jitter.dy + source.metrics.baselineShift) * g.fontSize

      ctx.save()
      ctx.translate(cx, y)
      ctx.rotate(jitter.rotation)
      ctx.direction = piece.drawRtl ? 'rtl' : 'ltr'
      ctx.globalAlpha = jitter.alpha
      source.draw(ctx, piece.text, -piece.glyphWidth / 2, 0, size, jitter.variant)
      // A faint second pass, nudged by a fraction of a pixel, imitates ink
      // pooling along the stroke the way a real pen does.
      ctx.globalAlpha = jitter.alpha * 0.25
      source.draw(ctx, piece.text, -piece.glyphWidth / 2 + 0.35, 0.25, size, jitter.variant)
      ctx.restore()
    }
  }
  ctx.restore()
}

/** Creates a canvas for a page at the given pixel scale. */
export function createPageCanvas(doc: DocumentLayout, scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(doc.geometry.width * scale)
  canvas.height = Math.round(doc.geometry.height * scale)
  return canvas
}
