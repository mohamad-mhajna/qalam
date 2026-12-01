import type { GlyphSource } from '../../fonts/types'
import type { Script } from '../script'
import type { ScriptRenderer, Segment } from './types'

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/**
 * Splits a run into grapheme clusters (so Hebrew niqqud and Latin accents stay
 * on their letter). Advances are measured as prefix differences —
 * `width("ab") - width("a")` — which keeps the font's kerning intact even
 * though every letter is drawn separately.
 */
export function createGraphemeRenderer(script: Script): ScriptRenderer {
  return {
    script,
    segment(run: string, source: GlyphSource, sizePx: number): Segment[] {
      const out: Segment[] = []
      let prevWidth = 0
      for (const { segment, index } of graphemes.segment(run)) {
        const width = source.measure(run.slice(0, index + segment.length), sizePx)
        out.push({ text: segment, offset: index, advance: Math.max(0, width - prevWidth) })
        prevWidth = width
      }
      return out
    },
  }
}
