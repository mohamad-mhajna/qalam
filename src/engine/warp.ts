import type { LetterForm } from './realism'

export type Canvas2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D
type AnyCanvas = OffscreenCanvas | HTMLCanvasElement

function makeCanvas(w: number, h: number): AnyCanvas {
  // A DOM canvas sees the page's web fonts in every browser; OffscreenCanvas is only the fallback (workers).
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/** Scratch canvases, reused for every letter and grown as needed. CPU-backed, since we read their pixels. */
class Scratch {
  private canvases: AnyCanvas[] = []
  get(i: number, w: number, h: number): { canvas: AnyCanvas; ctx: Canvas2D } {
    let c = this.canvases[i]
    if (!c || c.width < w || c.height < h) {
      c = makeCanvas(Math.max(w, c?.width ?? 0, 64), Math.max(h, c?.height ?? 0, 64))
      this.canvases[i] = c
    }
    const ctx = c.getContext('2d', { willReadFrequently: true }) as Canvas2D
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, w, h)
    return { canvas: c, ctx }
  }
}

const scratch = new Scratch()

export interface WarpBox {
  /** Box around the letter, in the letter's local units (baseline at y = 0). */
  x: number
  y: number
  w: number
  h: number
}

export interface DrawnForm {
  canvas: AnyCanvas
  box: WarpBox
}

/**
 * Drawn letter forms, kept across redraws. Cleared whenever something that
 * changes every drawing (resolution, ink colour, seed, amount) changes; capped
 * so a long document can't grow it without bound.
 */
const forms = new Map<string, DrawnForm>()
let formsContext = ''
const MAX_FORMS = 1500

export interface FormRequest {
  /** Identifies the letter: font, text, size, direction, variant. */
  key: string
  /** Everything else the drawing depends on: resolution, ink, seed, amount. */
  context: string
  scale: number
  box: WarpBox
  fontSize: number
  form: LetterForm
  ink: string
  direction: CanvasDirection
  paint: (ctx: Canvas2D) => void
}

/** A letter drawn with `form` applied, from the cache when possible. */
export function letterFormDrawing(req: FormRequest): DrawnForm {
  if (req.context !== formsContext) {
    forms.clear()
    formsContext = req.context
  }
  const hit = forms.get(req.key)
  if (hit) return hit
  if (forms.size >= MAX_FORMS) forms.clear()
  const drawn = { canvas: drawForm(req), box: req.box }
  forms.set(req.key, drawn)
  return drawn
}

/**
 * Paints the letter at device resolution (`scale` device pixels per unit),
 * plus slightly offset copies for pen pressure, then rebuilds its pixels row
 * by row: each row slides sideways along a smooth bend, and the ink thins in
 * one direction.
 */
function drawForm({ scale, box, fontSize, form, ink, direction, paint }: FormRequest): AnyCanvas {
  const W = Math.max(1, Math.ceil(box.w * scale))
  const H = Math.max(1, Math.ceil(box.h * scale))

  const a = scratch.get(0, W, H)
  a.ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale)
  a.ctx.fillStyle = ink
  a.ctx.direction = direction
  paint(a.ctx)
  a.ctx.globalAlpha = 0.25
  a.ctx.translate(0.35, 0.25) // faint ink pooling along the stroke
  paint(a.ctx)
  if (form.weight > 0) {
    // Heavier pressure: solid copies stepped along a short line, not one faint ghost.
    const ox = Math.cos(form.weightAngle) * form.weight * fontSize
    const oy = Math.sin(form.weightAngle) * form.weight * fontSize
    a.ctx.globalAlpha = 0.85
    a.ctx.translate(ox / 2, oy / 2)
    paint(a.ctx)
    a.ctx.translate(ox / 2, oy / 2)
    paint(a.ctx)
  }

  const src = a.ctx.getImageData(0, 0, W, H)
  const out = new ImageData(W, H)
  shiftRows(src.data, out.data, W, H, form, fontSize * scale)
  // A canvas of its own: cached forms are never drawn on again.
  const canvas = makeCanvas(W, H)
  ;(canvas.getContext('2d') as Canvas2D).putImageData(out, 0, 0)
  return canvas
}

/**
 * Row-by-row resampling: row y moves right by `bend · sin(…)` pixels with
 * linear interpolation, and every pixel's alpha is scaled by a linear fade.
 * Exported for tests.
 */
export function shiftRows(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  W: number,
  H: number,
  shape: LetterForm,
  emPx: number,
): void {
  const bendPx = shape.bend * emPx
  const waves = Math.PI * 2 * shape.bendWaves
  // Fade: alpha × (1 − fade · t), t running 0→1 across the box along fadeAngle.
  const fx = Math.cos(shape.fadeAngle)
  const fy = Math.sin(shape.fadeAngle)
  const span = Math.abs(fx) * W + Math.abs(fy) * H || 1
  const cx = W / 2
  const cy = H / 2

  for (let y = 0; y < H; y++) {
    const dx = bendPx * Math.sin(((y + 0.5) / H) * waves + shape.bendPhase)
    const whole = Math.floor(dx)
    const f = dx - whole // share taken from the pixel one step further left
    const row = y * W * 4
    const rowFade = (y + 0.5 - cy) * fy
    for (let x = 0; x < W; x++) {
      const s0 = x - whole
      const s1 = s0 - 1
      const i0 = s0 >= 0 && s0 < W ? row + s0 * 4 : -1
      const i1 = s1 >= 0 && s1 < W ? row + s1 * 4 : -1
      const a0 = i0 >= 0 ? src[i0 + 3] * (1 - f) : 0
      const a1 = i1 >= 0 ? src[i1 + 3] * f : 0
      const alpha = a0 + a1
      if (alpha === 0) continue
      const o = row + x * 4
      // Colour: alpha-weighted mix of the two sources (they are almost always the same ink).
      for (let k = 0; k < 3; k++) {
        dst[o + k] = ((i0 >= 0 ? src[i0 + k] * a0 : 0) + (i1 >= 0 ? src[i1 + k] * a1 : 0)) / alpha
      }
      const t = shape.fade > 0 ? ((x + 0.5 - cx) * fx + rowFade) / span + 0.5 : 0
      dst[o + 3] = alpha * (1 - shape.fade * Math.min(1, Math.max(0, t)))
    }
  }
}
