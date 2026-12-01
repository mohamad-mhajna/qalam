import { describe, expect, it } from 'vitest'
import { boxRect, GRID_COLUMNS, MARKER_CENTERS, SHEET_HEIGHT_MM, writingRect } from './layout'
import { decodeSheetId, encodeSheetId } from './sheetId'
import { SHEETS } from './sheets'

describe('sheet id', () => {
  it('round-trips every sheet', () => {
    for (const s of SHEETS) expect(decodeSheetId(encodeSheetId(s.index))).toEqual({ sheetIndex: s.index, version: 1 })
  })

  it('rejects the pattern read backwards (upside-down photo)', () => {
    for (const s of SHEETS) expect(decodeSheetId(encodeSheetId(s.index).reverse())).toBeNull()
  })

  it('rejects a single flipped bit', () => {
    const cells = encodeSheetId(2)
    cells[4] = !cells[4]
    expect(decodeSheetId(cells)).toBeNull()
  })
})

describe('sheet layout', () => {
  it('fits every sheet between the top and bottom markers', () => {
    const bottomMarkerTop = MARKER_CENTERS[3].y - 4
    for (const s of SHEETS) {
      const last = boxRect(s.slots.length - 1)
      expect(last.y + last.h).toBeLessThan(bottomMarkerTop)
      expect(last.y + last.h).toBeLessThan(SHEET_HEIGHT_MM)
    }
  })

  it('keeps the writing area inside its box', () => {
    const b = boxRect(GRID_COLUMNS + 3)
    const w = writingRect(GRID_COLUMNS + 3)
    expect(w.x).toBeGreaterThan(b.x)
    expect(w.y).toBeGreaterThan(b.y)
    expect(w.x + w.w).toBeLessThan(b.x + b.w)
    expect(w.y + w.h).toBeLessThan(b.y + b.h)
  })
})
