import { connectedComponents, type Component } from './components'
import type { GrayImage } from './image'
import { adaptiveThreshold } from './threshold'
import type { Point } from '../template/layout'

const MAX_CANDIDATES = 24

/**
 * Finds the four solid corner squares of a template sheet in a photo.
 *
 * 1. Adaptive threshold → dark blobs.
 * 2. Keep blobs that look like filled squares (square bounding box, mostly
 *    filled, not touching the photo's edge, plausible size).
 * 3. Among those, pick the four of similar size that span the largest convex
 *    quadrilateral — the corner markers are by construction the outermost.
 *
 * Returns the centres in clockwise order starting from the top-left-most;
 * which one is really the sheet's top-left is decided later via the sheet ID.
 */
export function findCornerMarkers(img: GrayImage): Point[] | null {
  const minDim = Math.min(img.width, img.height)
  const dark = adaptiveThreshold(img, Math.round(minDim / 4), 0.6)
  const { components } = connectedComponents(dark, img.width, img.height)

  const minSide = minDim * 0.012
  const maxSide = minDim * 0.12
  const candidates = components
    .filter((c) => {
      const w = c.maxX - c.minX + 1
      const h = c.maxY - c.minY + 1
      if (w < minSide || h < minSide || w > maxSide || h > maxSide) return false
      if (c.minX === 0 || c.minY === 0 || c.maxX === img.width - 1 || c.maxY === img.height - 1) return false
      const aspect = w / h
      return aspect > 0.6 && aspect < 1.6 && c.area / (w * h) > 0.72
    })
    .sort((a, b) => b.area - a.area)
    .slice(0, MAX_CANDIDATES)

  let best: Component[] | null = null
  let bestArea = 0
  const n = candidates.length
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++) {
          const quad = [candidates[a], candidates[b], candidates[c], candidates[d]]
          const sides = quad.map((q) => Math.sqrt(q.area))
          if (Math.max(...sides) / Math.min(...sides) > 1.7) continue
          const ordered = orderClockwise(quad.map((q) => ({ x: q.cx, y: q.cy })))
          if (!isConvex(ordered)) continue
          const area = polygonArea(ordered)
          if (area > bestArea) {
            bestArea = area
            best = quad
          }
        }
  // The sheet should fill a reasonable part of the photo.
  if (!best || bestArea < img.width * img.height * 0.08) return null
  return orderClockwise(best.map((q) => ({ x: q.cx, y: q.cy })))
}

/** Clockwise (in image coordinates, y down) starting from the point nearest the top-left. */
export function orderClockwise(points: Point[]): Point[] {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length
  const sorted = points.slice().sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx))
  let start = 0
  for (let i = 1; i < sorted.length; i++) if (sorted[i].x + sorted[i].y < sorted[start].x + sorted[start].y) start = i
  return [...sorted.slice(start), ...sorted.slice(0, start)]
}

function isConvex(p: Point[]): boolean {
  let sign = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i]
    const b = p[(i + 1) % p.length]
    const c = p[(i + 2) % p.length]
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
    if (cross === 0) return false
    if (sign === 0) sign = Math.sign(cross)
    else if (Math.sign(cross) !== sign) return false
  }
  return true
}

function polygonArea(p: Point[]): number {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i]
    const b = p[(i + 1) % p.length]
    s += a.x * b.y - b.x * a.y
  }
  return Math.abs(s) / 2
}
