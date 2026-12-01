import { connectedComponents } from './components'
import { applyHomography, type Homography } from './homography'
import { percentile, sample, type GrayImage } from './image'
import type { Rect } from '../template/layout'

/** Resolution at which boxes are resampled from the photo. */
export const PX_PER_MM = 10

/** Smallest blob kept as ink (a full stop is far bigger; dust usually isn't). */
const MIN_COMPONENT_PX = 6
/** Less total ink than this and the box counts as empty. */
const MIN_INK_PX = 40

/** Resamples a rectangle of the sheet (in mm) from the photo through `h`. */
export function sampleRect(img: GrayImage, h: Homography, rect: Rect, pxPerMm = PX_PER_MM): GrayImage {
  const width = Math.max(1, Math.round(rect.w * pxPerMm))
  const height = Math.max(1, Math.round(rect.h * pxPerMm))
  const data = new Uint8ClampedArray(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = applyHomography(h, rect.x + (x + 0.5) / pxPerMm, rect.y + (y + 0.5) / pxPerMm)
      data[y * width + x] = sample(img, p.x, p.y)
    }
  }
  return { width, height, data }
}

export interface ExtractedInk {
  mask: Uint8ClampedArray
  width: number
  height: number
  /** Ink bounding box inside the sampled rect, in pixels. */
  left: number
  top: number
}

/**
 * Turns a resampled writing area into an alpha mask of just the ink.
 *
 * Brightness is judged relative to this box's own paper level, so shadows
 * and colour casts don't matter. Pale printed guides (≈75% of paper
 * brightness) fall above the ink ramp and vanish; pen strokes don't.
 * Thin blobs hugging the edge — remnants of the printed box border when the
 * photo is slightly misaligned — and specks of dust are dropped.
 */
export function extractInk(box: GrayImage): ExtractedInk | null {
  const { width: w, height: h, data } = box
  const paper = percentile(data, 0.9)
  if (paper < 60) return null
  const hi = paper * 0.62
  const lo = paper * 0.3
  const alpha = new Float32Array(w * h)
  const binary = new Uint8Array(w * h)
  for (let i = 0; i < data.length; i++) {
    const a = Math.min(1, Math.max(0, (hi - data[i]) / (hi - lo)))
    alpha[i] = a
    binary[i] = a >= 0.35 ? 1 : 0
  }

  const { labels, components } = connectedComponents(binary, w, h)
  const edgeBand = 2
  const kept = new Set<number>()
  let inkArea = 0
  for (const c of components) {
    if (c.area < MIN_COMPONENT_PX) continue
    const bw = c.maxX - c.minX + 1
    const bh = c.maxY - c.minY + 1
    const touchesEdge = c.minX < edgeBand || c.minY < edgeBand || c.maxX >= w - edgeBand || c.maxY >= h - edgeBand
    const borderLike = touchesEdge && ((bw <= 1.5 * PX_PER_MM && bh > h * 0.3) || (bh <= 1.5 * PX_PER_MM && bw > w * 0.3))
    if (borderLike) continue
    kept.add(c.label)
    inkArea += c.area
  }
  if (inkArea < MIN_INK_PX) return null

  // Keep anti-aliased fringe pixels next to kept strokes; clear everything else.
  const out = new Uint8ClampedArray(w * h)
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (alpha[i] === 0) continue
      let near = false
      for (let dy = -1; dy <= 1 && !near; dy++)
        for (let dx = -1; dx <= 1 && !near; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && kept.has(labels[ny * w + nx])) near = true
        }
      if (!near) continue
      out[i] = Math.round(alpha[i] * 255)
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }

  const cw = maxX - minX + 1
  const ch = maxY - minY + 1
  const mask = new Uint8ClampedArray(cw * ch)
  for (let y = 0; y < ch; y++) mask.set(out.subarray((minY + y) * w + minX, (minY + y) * w + minX + cw), y * cw)
  return { mask, width: cw, height: ch, left: minX, top: minY }
}
