/** 8-bit grayscale image (0 = black, 255 = white). */
export interface GrayImage {
  width: number
  height: number
  data: Uint8ClampedArray
}

export function createGray(width: number, height: number, fill = 255): GrayImage {
  return { width, height, data: new Uint8ClampedArray(width * height).fill(fill) }
}

/** RGBA (canvas ImageData layout) → luminance (Rec. 709). */
export function rgbaToGray(rgba: Uint8ClampedArray, width: number, height: number): GrayImage {
  const out = new Uint8ClampedArray(width * height)
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    out[i] = 0.2126 * rgba[j] + 0.7152 * rgba[j + 1] + 0.0722 * rgba[j + 2]
  }
  return { width, height, data: out }
}

/** Bilinear sample; outside the image reads as white paper. */
export function sample(img: GrayImage, x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  if (x0 < 0 || y0 < 0 || x0 + 1 >= img.width || y0 + 1 >= img.height) return 255
  const fx = x - x0
  const fy = y - y0
  const i = y0 * img.width + x0
  const d = img.data
  const top = d[i] + (d[i + 1] - d[i]) * fx
  const bottom = d[i + img.width] + (d[i + img.width + 1] - d[i + img.width]) * fx
  return top + (bottom - top) * fy
}

/** Value below which `p` (0..1) of the samples fall. */
export function percentile(values: ArrayLike<number>, p: number): number {
  const sorted = Float32Array.from(values).sort()
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)))]
}
