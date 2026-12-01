import type { GlyphSource } from '../fonts/types'

/** Monospace stand-in for a font: every grapheme is half the font size wide. Test-only. */
export const fakeSource: GlyphSource = {
  id: 'fake',
  shapesText: true,
  metrics: { scale: 1, baselineShift: 0 },
  measure: (text, size) => [...new Intl.Segmenter().segment(text)].length * size * 0.5,
  draw: () => {},
}
