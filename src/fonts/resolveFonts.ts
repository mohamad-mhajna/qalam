import type { Script } from '../engine/script'
import { DEFAULT_FONTS } from './catalog'
import { hasGlyphSource } from './registry'

/** Replaces font ids that no longer exist (e.g. deleted handwriting) with the defaults. */
export function resolveFonts(fonts: Record<Script, string>): Record<Script, string> {
  const out = { ...fonts }
  for (const script of Object.keys(out) as Script[]) if (!hasGlyphSource(out[script])) out[script] = DEFAULT_FONTS[script]
  return out
}
