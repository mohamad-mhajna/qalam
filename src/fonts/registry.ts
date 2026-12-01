import { FONTS } from './catalog'
import { FontGlyphSource } from './fontGlyphSource'
import type { GlyphSource } from './types'

const fontSources = new Map<string, FontGlyphSource>(FONTS.map((def) => [def.id, new FontGlyphSource(def)]))
/** Sources added at runtime (the user's own handwriting). */
const customSources = new Map<string, GlyphSource>()

/** Looks up a glyph source by id; unknown ids fall back to the first bundled font. */
export function getGlyphSource(id: string): GlyphSource {
  return customSources.get(id) ?? fontSources.get(id) ?? fontSources.values().next().value!
}

export function hasGlyphSource(id: string): boolean {
  return customSources.has(id) || fontSources.has(id)
}

export function registerGlyphSource(source: GlyphSource): void {
  customSources.set(source.id, source)
}

export function unregisterGlyphSource(id: string): void {
  customSources.delete(id)
}

/**
 * Downloads whatever font subsets are needed to draw `text` with the given
 * fonts. Resolves to `true` when new font data arrived.
 */
export async function ensureFontsLoaded(fontIds: Iterable<string>, text: string): Promise<boolean> {
  const unique = new Set(fontIds)
  const results = await Promise.all([...unique].map((id) => fontSources.get(id)?.ensureLoaded(text) ?? false))
  return results.some(Boolean)
}
