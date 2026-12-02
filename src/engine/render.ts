import type { DocumentLayout, GlyphSourceLookup } from './layout'
import { drawPaper } from './paper'
import { FORMS_PER_LETTER, letterForm, lineDrift, NO_SHAPE } from './realism'
import type { DocumentSettings } from './settings'
import { letterFormDrawing } from './warp'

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

  const target = ctx
  target.fillStyle = settings.ink.color
  const r = settings.realism
  const formContext = `${scale}|${settings.ink.color}|${r.seed}|${r.shapeVariation}`
  for (const line of page.lines) {
    const drift = lineDrift(settings.realism, pageIndex, line.index)
    for (const piece of line.pieces) {
      if (piece.isSpace) continue
      const source = getSource(piece.fontId)
      const { jitter } = piece
      const size = g.fontSize * source.metrics.scale * jitter.scale
      const cx = piece.x + piece.glyphWidth / 2
      const y = line.baseline + (drift(cx, g.fontSize) + jitter.dy + source.metrics.baselineShift) * g.fontSize

      target.save()
      target.translate(cx, y)
      target.rotate(jitter.rotation)
      target.direction = piece.drawRtl ? 'rtl' : 'ltr'
      target.globalAlpha = jitter.alpha
      if (jitter.shape !== NO_SHAPE) {
        // One of a few pre-drawn forms of this letter, drawn at the un-jittered size…
        const { shape } = jitter
        const base = g.fontSize * source.metrics.scale
        const width = piece.glyphWidth / jitter.scale
        const pad = base * 0.3
        const box = { x: -width / 2 - pad, y: -base * 1.25, w: width + pad * 2, h: base * 1.95 }
        const formIndex = Math.min(FORMS_PER_LETTER - 1, Math.floor(shape.form * FORMS_PER_LETTER))
        // Quantised so cached forms can be shared; still picks evenly among 2, 3, 4 or 6 scanned variants.
        const variant = (Math.floor(jitter.variant * 12) + 0.5) / 12
        const letter = `${piece.fontId}|${piece.text}`
        const drawn = letterFormDrawing({
          key: `${letter}|${Math.round(base * 100)}|${target.direction}|${variant}|${formIndex}`,
          context: formContext,
          scale,
          box,
          fontSize: base,
          form: letterForm(r, letter, formIndex),
          ink: settings.ink.color,
          direction: target.direction,
          paint: (c) => source.draw(c as CanvasRenderingContext2D, piece.text, -width / 2, 0, base, variant),
        })
        // …then given this copy's own size, slant and proportions.
        target.scale(jitter.scale, jitter.scale)
        target.transform(1, 0, -shape.slant, 1, 0, 0)
        target.scale(shape.stretchX, shape.stretchY)
        target.drawImage(drawn.canvas, drawn.box.x, drawn.box.y, drawn.box.w, drawn.box.h)
      } else {
        source.draw(target, piece.text, -piece.glyphWidth / 2, 0, size, jitter.variant)
        // A faint second pass, nudged by a fraction of a pixel, imitates ink
        // pooling along the stroke the way a real pen does.
        target.globalAlpha = jitter.alpha * 0.25
        source.draw(target, piece.text, -piece.glyphWidth / 2 + 0.35, 0.25, size, jitter.variant)
      }
      target.restore()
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
