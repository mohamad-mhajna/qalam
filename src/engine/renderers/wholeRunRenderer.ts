import type { GlyphSource } from '../../fonts/types'
import type { Script } from '../script'
import type { ScriptRenderer, Segment } from './types'

/**
 * Draws each run as one unbroken piece. Used for connected scripts, where
 * jittering letters independently would break the joins between them.
 */
export function createWholeRunRenderer(script: Script): ScriptRenderer {
  return {
    script,
    segment(run: string, source: GlyphSource, sizePx: number): Segment[] {
      return [{ text: run, offset: 0, advance: source.measure(run, sizePx) }]
    },
  }
}
