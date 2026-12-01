import { describe, expect, it } from 'vitest'
import { fakeSource } from '../engine/testing'
import { HandwritingGlyphSource, type LoadedGlyph } from './HandwritingGlyphSource'

const glyph = (char: string, variant: number, widthEm: number): LoadedGlyph => ({
  meta: { char, variant, widthEm, heightEm: 0.5, baselineEm: 0.5 },
  image: { width: 10, height: 10 } as unknown as LoadedGlyph['image'],
})

const source = new HandwritingGlyphSource('hw:test', 0.1, [glyph('a', 0, 0.4), glyph('a', 1, 0.6), glyph('b', 0, 0.5)], () => fakeSource)

describe('HandwritingGlyphSource', () => {
  it('measures scanned letters by their width plus spacing', () => {
    expect(source.measure('ab', 100)).toBeCloseTo((0.4 + 0.1 + 0.5 + 0.1) * 100)
  })

  it('falls back to a font for characters the user did not write', () => {
    // fakeSource: half the size per grapheme
    expect(source.measure('z', 100)).toBeCloseTo(50)
  })

  it('does not shape text, so connected scripts will choose forms themselves', () => {
    expect(source.shapesText).toBe(false)
  })
})
