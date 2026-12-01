/// <reference lib="webworker" />
import type { ScannedPngGlyph } from '../types'
import { rgbaToGray } from './image'
import { scanSheet, type ScanError } from './scanSheet'

export interface ScanRequest {
  id: number
  file: Blob
}

export type ScanResponse =
  | { id: number; ok: true; sheetIndex: number; glyphs: ScannedPngGlyph[]; emptySlots: number }
  | { id: number; ok: false; error: ScanError | 'unreadable' }

/** Big enough for ~10 px/mm on a page that fills the frame; small enough to stay fast. */
const MAX_SIDE = 2600

async function maskToPng(mask: Uint8ClampedArray, width: number, height: number): Promise<Blob> {
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < mask.length; i++) rgba[i * 4 + 3] = mask[i] // black ink, alpha = coverage
  const canvas = new OffscreenCanvas(width, height)
  canvas.getContext('2d')!.putImageData(new ImageData(rgba, width, height), 0, 0)
  return canvas.convertToBlob({ type: 'image/png' })
}

self.onmessage = async (e: MessageEvent<ScanRequest>) => {
  const { id, file } = e.data
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    self.postMessage({ id, ok: false, error: 'unreadable' } satisfies ScanResponse)
    return
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const result = scanSheet(rgbaToGray(ctx.getImageData(0, 0, w, h).data, w, h))
  if (!result.ok) {
    self.postMessage({ id, ok: false, error: result.error } satisfies ScanResponse)
    return
  }
  const glyphs = await Promise.all(
    result.glyphs.map(async ({ mask, maskWidth, maskHeight, ...metrics }) => ({
      ...metrics,
      png: await maskToPng(mask, maskWidth, maskHeight),
    })),
  )
  self.postMessage({ id, ok: true, sheetIndex: result.sheet.index, glyphs, emptySlots: result.emptySlots } satisfies ScanResponse)
}
