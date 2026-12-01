import { FONTS } from './catalog'
import { FontGlyphSource } from './fontGlyphSource'
import type { GlyphSource } from './types'

const sources = new Map<string, FontGlyphSource>(FONTS.map((def) => [def.id, new FontGlyphSource(def)]))

/**
 * Looks up a glyph source by id. Phase 2 registers user-made handwriting
 * sources here alongside the bundled fonts.
 */
export function getGlyphSource(id: string): GlyphSource {
  return sources.get(id) ?? sources.values().next().value!
}

/**
 * Downloads whatever font subsets are needed to draw `text` with the given
 * fonts. Resolves to `true` when new font data arrived.
 */
export async function ensureFontsLoaded(fontIds: Iterable<string>, text: string): Promise<boolean> {
  const unique = new Set(fontIds)
  const results = await Promise.all([...unique].map((id) => sources.get(id)?.ensureLoaded(text) ?? false))
  return results.some(Boolean)
}
