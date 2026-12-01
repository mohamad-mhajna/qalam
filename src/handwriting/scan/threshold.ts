import type { GrayImage } from './image'

/**
 * Adaptive threshold: a pixel is "dark" when it is clearly darker than the
 * average of its neighbourhood. Copes with shadows and uneven light across a
 * phone photo, where a single global threshold fails.
 *
 * Uses an integral image, so cost is O(pixels) regardless of window size.
 */
export function adaptiveThreshold(img: GrayImage, windowSize: number, ratio = 0.6): Uint8Array {
  const { width: w, height: h, data } = img
  const integral = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let rowSum = 0
    for (let x = 0; x < w; x++) {
      rowSum += data[y * w + x]
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + rowSum
    }
  }
  const half = Math.max(1, Math.floor(windowSize / 2))
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - half)
    const y1 = Math.min(h, y + half + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - half)
      const x1 = Math.min(w, x + half + 1)
      const sum =
        integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0]
      const mean = sum / ((x1 - x0) * (y1 - y0))
      out[y * w + x] = data[y * w + x] < mean * ratio ? 1 : 0
    }
  }
  return out
}
