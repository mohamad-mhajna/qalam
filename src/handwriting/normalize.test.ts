import { describe, expect, it } from 'vitest'
import { normalizeGlyphs } from './normalize'

const g = (char: string, heightMm: number, bottomBelowGuideMm = 0.5, widthMm = 5) => ({
  char,
  widthMm,
  heightMm,
  bottomBelowGuideMm,
})

describe('normalizeGlyphs', () => {
  it('scales so small letters are the same size no matter how big you write', () => {
    const small = normalizeGlyphs([g('a', 4), g('n', 4), g('o', 4)])
    const big = normalizeGlyphs([g('a', 8), g('n', 8), g('o', 8)])
    expect(small[0].heightEm).toBeCloseTo(0.4)
    expect(big[0].heightEm).toBeCloseTo(0.4)
  })

  it('puts the baseline at the bottom of letters that sit on the line', () => {
    const [a] = normalizeGlyphs([g('a', 4)])
    expect(a.baselineEm).toBeCloseTo(a.heightEm)
  })

  it('places descenders using the guide, corrected for how this person writes', () => {
    // writes 0.5 mm below the guide; the "g" reaches 3.5 mm below it → 3 mm below baseline
    const [, , gl] = normalizeGlyphs([g('a', 4, 0.5), g('n', 4, 0.5), g('g', 7, 3.5)])
    const emMm = 4 / 0.4
    expect(gl.heightEm - gl.baselineEm).toBeCloseTo(3 / emMm)
  })

  it('numbers repeated characters as variants', () => {
    const out = normalizeGlyphs([g('a', 4), g('b', 6), g('a', 4)])
    expect(out.map((x) => x.variant)).toEqual([0, 0, 1])
  })

  it('falls back to capitals when there are no small letters', () => {
    const [A] = normalizeGlyphs([g('A', 7), g('B', 7)])
    expect(A.heightEm).toBeCloseTo(0.62)
  })

  it('normalises Hebrew and Latin separately', () => {
    const out = normalizeGlyphs([g('a', 3), g('n', 3), g('מ', 6), g('ס', 6), g('1', 3.6)])
    expect(out[0].heightEm).toBeCloseTo(0.4)
    expect(out[2].heightEm).toBeCloseTo(0.5)
    // digits follow Latin
    expect(out[4].heightEm).toBeCloseTo(3.6 / (3 / 0.4))
  })
})
