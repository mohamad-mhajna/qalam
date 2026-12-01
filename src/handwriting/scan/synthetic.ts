/**
 * Test-only: rasterises a filled-in template and "photographs" it with
 * perspective, uneven lighting and noise, so the scanner can be tested in
 * Node without a browser or a camera.
 */
import { boxRect, baselineY, idCellRect, ID_CELL_COUNT, MARKER_CENTERS, MARKER_SIZE_MM, SHEET_HEIGHT_MM, SHEET_WIDTH_MM, LABEL_STRIP_MM, type Point } from '../template/layout'
import { encodeSheetId } from '../template/sheetId'
import type { SheetDefinition } from '../types'
import { applyHomography, solveHomography } from './homography'
import { createGray, sample, type GrayImage } from './image'
import { mulberry32 } from '../../engine/random'

export interface FakeLetter {
  slot: number
  /** Ink box in mm, relative to the slot's baseline guide (x from box left). */
  x: number
  width: number
  /** Height above the baseline. */
  height: number
  /** How far the ink extends below the baseline. */
  descent: number
}

function fillRect(img: GrayImage, ppm: number, x: number, y: number, w: number, h: number, value: number) {
  const x0 = Math.round(x * ppm)
  const y0 = Math.round(y * ppm)
  const x1 = Math.round((x + w) * ppm)
  const y1 = Math.round((y + h) * ppm)
  for (let py = Math.max(0, y0); py < Math.min(img.height, y1); py++)
    for (let px = Math.max(0, x0); px < Math.min(img.width, x1); px++) img.data[py * img.width + px] = value
}

/** A flat, perfect scan of the sheet with "letters" drawn as hollow rectangles. */
export function renderFilledSheet(sheet: SheetDefinition, letters: FakeLetter[], ppm = 8): GrayImage {
  const img = createGray(Math.round(SHEET_WIDTH_MM * ppm), Math.round(SHEET_HEIGHT_MM * ppm), 245)
  for (const c of MARKER_CENTERS)
    fillRect(img, ppm, c.x - MARKER_SIZE_MM / 2, c.y - MARKER_SIZE_MM / 2, MARKER_SIZE_MM, MARKER_SIZE_MM, 15)
  const bits = encodeSheetId(sheet.index)
  for (let i = 0; i < ID_CELL_COUNT; i++) if (bits[i]) {
    const r = idCellRect(i)
    fillRect(img, ppm, r.x, r.y, r.w, r.h, 15)
  }
  sheet.slots.forEach((_, i) => {
    const b = boxRect(i)
    for (const [x, y, w, h] of [
      [b.x, b.y, b.w, 0.3],
      [b.x, b.y + b.h - 0.3, b.w, 0.3],
      [b.x, b.y, 0.3, b.h],
      [b.x + b.w - 0.3, b.y, 0.3, b.h],
    ])
      fillRect(img, ppm, x, y, w, h, 185)
    fillRect(img, ppm, b.x + 1, b.y + 1, 2.5, 3, 160) // the printed hint character
    fillRect(img, ppm, b.x, b.y + LABEL_STRIP_MM, b.w, 0.2, 200)
    fillRect(img, ppm, b.x + 1, baselineY(i), b.w - 2, 0.25, 190) // baseline guide
  })
  for (const l of letters) {
    const b = boxRect(l.slot)
    const top = baselineY(l.slot) - l.height
    const left = b.x + l.x
    const stroke = 0.6
    const total = l.height + l.descent
    fillRect(img, ppm, left, top, l.width, stroke, 40)
    fillRect(img, ppm, left, top + total - stroke, l.width, stroke, 40)
    fillRect(img, ppm, left, top, stroke, total, 40)
    fillRect(img, ppm, left + l.width - stroke, top, stroke, total, 40)
  }
  return img
}

/**
 * Places the flat sheet into a larger "photo": the page corners land on
 * `corners` (clockwise from the sheet's top-left), on a dark table, with a
 * lighting falloff and sensor noise.
 */
export function photograph(flat: GrayImage, ppm: number, corners: Point[], width: number, height: number, seed = 1): GrayImage {
  const pageCorners = [
    { x: 0, y: 0 },
    { x: SHEET_WIDTH_MM, y: 0 },
    { x: SHEET_WIDTH_MM, y: SHEET_HEIGHT_MM },
    { x: 0, y: SHEET_HEIGHT_MM },
  ]
  const toPage = solveHomography(corners, pageCorners)
  const rand = mulberry32(seed)
  const out = createGray(width, height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = applyHomography(toPage, x, y)
      const onPage = p.x >= 0 && p.y >= 0 && p.x < SHEET_WIDTH_MM && p.y < SHEET_HEIGHT_MM
      const base = onPage ? sample(flat, p.x * ppm, p.y * ppm) : 70
      const light = 0.72 + 0.3 * (x / width) * (1 - 0.4 * (y / height))
      out.data[y * width + x] = base * light + (rand() - 0.5) * 16
    }
  return out
}
