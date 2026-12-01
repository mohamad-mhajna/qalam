/**
 * Deterministic, seedable randomness.
 *
 * Every random decision in the renderer is derived from `(seed, ...keys)`, not
 * from a single shared stream. That way editing one paragraph doesn't reshuffle
 * the jitter of every glyph after it — only the glyphs whose keys changed.
 */

/** 32-bit string/number hash (FNV-1a, then avalanched). */
export function hash(...parts: Array<string | number>): number {
  let h = 0x811c9dc5
  for (const part of parts) {
    const s = String(part)
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    // separator so ("ab","c") !== ("a","bc")
    h ^= 0xff
    h = Math.imul(h, 0x01000193)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

/** mulberry32 PRNG: small, fast, good enough for visual noise. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number
  /** Uniform in [-1, 1). */
  signed(): number
  /** Approximately normal in [-1, 1] (average of 3 uniforms), favours small values. */
  soft(): number
}

export function createRng(...keys: Array<string | number>): Rng {
  const next = mulberry32(hash(...keys))
  return {
    next,
    signed: () => next() * 2 - 1,
    soft: () => (next() + next() + next()) / 1.5 - 1,
  }
}
