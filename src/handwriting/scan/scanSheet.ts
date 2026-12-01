import { idCellRect, ID_CELL_COUNT, MARKER_CENTERS, PAPER_SAMPLE_RECT, baselineY, writingRect } from '../template/layout'
import { decodeSheetId, TEMPLATE_VERSION } from '../template/sheetId'
import { sheetByIndex } from '../template/sheets'
import type { ScannedGlyph, SheetDefinition } from '../types'
import { extractInk, PX_PER_MM, sampleRect } from './extract'
import { solveHomography, type Homography } from './homography'
import { percentile, type GrayImage } from './image'
import { findCornerMarkers } from './markers'

export type ScanError = 'noMarkers' | 'noSheetId' | 'unknownSheet'

export type ScanResult =
  | { ok: true; sheet: SheetDefinition; glyphs: ScannedGlyph[]; emptySlots: number }
  | { ok: false; error: ScanError }

/** Reads the printed sheet-ID squares through a candidate page→photo mapping. */
function readSheetId(img: GrayImage, h: Homography): boolean[] {
  const paperPatch = sampleRect(img, h, PAPER_SAMPLE_RECT, 4)
  const paper = percentile(paperPatch.data, 0.9)
  const cells: boolean[] = []
  for (let i = 0; i < ID_CELL_COUNT; i++) {
    const r = idCellRect(i)
    // Look only at the middle of the cell so slight misalignment doesn't matter.
    const inner = { x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w: r.w * 0.5, h: r.h * 0.5 }
    const patch = sampleRect(img, h, inner, 4)
    const mean = patch.data.reduce((s, v) => s + v, 0) / patch.data.length
    cells.push(mean < paper * 0.55)
  }
  return cells
}

/**
 * Full pipeline for one photo: find the corner markers, try the four possible
 * orientations until the sheet ID validates, then cut every box's ink out.
 */
export function scanSheet(img: GrayImage): ScanResult {
  const corners = findCornerMarkers(img)
  if (!corners) return { ok: false, error: 'noMarkers' }

  for (let rotation = 0; rotation < 4; rotation++) {
    const dst = [0, 1, 2, 3].map((i) => corners[(i + rotation) % 4])
    let h: Homography
    try {
      h = solveHomography(MARKER_CENTERS, dst)
    } catch {
      continue
    }
    const id = decodeSheetId(readSheetId(img, h))
    if (!id) continue
    const sheet = sheetByIndex(id.sheetIndex)
    if (!sheet || id.version !== TEMPLATE_VERSION) return { ok: false, error: 'unknownSheet' }

    const glyphs: ScannedGlyph[] = []
    let emptySlots = 0
    sheet.slots.forEach((slot, i) => {
      const rect = writingRect(i)
      const ink = extractInk(sampleRect(img, h, rect))
      if (!ink) {
        emptySlots++
        return
      }
      const bottomMm = rect.y + (ink.top + ink.height) / PX_PER_MM
      glyphs.push({
        char: slot.char,
        form: slot.form,
        mask: ink.mask,
        maskWidth: ink.width,
        maskHeight: ink.height,
        widthMm: ink.width / PX_PER_MM,
        heightMm: ink.height / PX_PER_MM,
        bottomBelowGuideMm: bottomMm - baselineY(i),
      })
    })
    return { ok: true, sheet, glyphs, emptySlots }
  }
  return { ok: false, error: 'noSheetId' }
}
