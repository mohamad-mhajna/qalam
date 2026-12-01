import { describe, expect, it } from 'vitest'
import { SHEETS } from '../template/sheets'
import { scanSheet } from './scanSheet'
import { photograph, renderFilledSheet, type FakeLetter } from './synthetic'

const sheet = SHEETS[0]
const PPM = 8

// Every third box is left empty; the rest get a "letter" of a known size.
const letters: FakeLetter[] = sheet.slots
  .map((_, slot) => ({ slot, x: 5 + (slot % 3), width: 6 + (slot % 4), height: 6 + (slot % 5), descent: slot % 7 === 0 ? 3 : 0 }))
  .filter((l) => l.slot % 3 !== 2)

const flat = renderFilledSheet(sheet, letters, PPM)

const tilted = [
  { x: 180, y: 140 },
  { x: 1560, y: 90 },
  { x: 1650, y: 2150 },
  { x: 120, y: 2080 },
]

describe('scanSheet', () => {
  it('reads a tilted, unevenly lit photo', () => {
    const result = scanSheet(photograph(flat, PPM, tilted, 1800, 2300))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.sheet.index).toBe(sheet.index)
    expect(result.glyphs.length).toBe(letters.length)
    expect(result.emptySlots).toBe(sheet.slots.length - letters.length)

    for (const l of letters) {
      const g = result.glyphs.find((_, i) => i === letters.indexOf(l))!
      expect(g.char).toBe(sheet.slots[l.slot].char)
      expect(g.widthMm).toBeCloseTo(l.width, 0)
      expect(g.heightMm).toBeCloseTo(l.height + l.descent, 0)
      expect(Math.abs(g.bottomBelowGuideMm - l.descent)).toBeLessThan(0.6)
    }
  })

  it('works when the photo is upside down', () => {
    const upsideDown = [tilted[2], tilted[3], tilted[0], tilted[1]]
    const result = scanSheet(photograph(flat, PPM, upsideDown, 1800, 2300, 7))
    expect(result.ok && result.sheet.index).toBe(sheet.index)
    expect(result.ok && result.glyphs.length).toBe(letters.length)
  })

  it('reports a photo without a template', () => {
    const blank = renderFilledSheet(sheet, [], PPM)
    blank.data.fill(240)
    expect(scanSheet(blank)).toEqual({ ok: false, error: 'noMarkers' })
  })
})
