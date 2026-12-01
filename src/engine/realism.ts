import { createRng } from './random'
import type { RealismSettings } from './settings'

/** Per-piece random offsets. All distances are multiples of the font size. */
export interface Jitter {
  /** Radians. */
  rotation: number
  /** Vertical offset from the baseline (× font size). */
  dy: number
  /** Size multiplier. */
  scale: number
  /** Extra space after the piece (× font size); may be negative. */
  spacing: number
  /** Ink opacity, 0..1. */
  alpha: number
  /** 0..1, picks between several drawings of the same letter (custom handwriting). */
  variant: number
}

/** Upper bounds reached when a slider is at 100%. */
export const REALISM_LIMITS = {
  rotationRad: (7 * Math.PI) / 180,
  wobble: 0.09,
  size: 0.16,
  spacing: 0.09,
  inkFade: 0.4,
} as const

export const NO_JITTER: Jitter = { rotation: 0, dy: 0, scale: 1, spacing: 0, alpha: 1, variant: 0 }

/**
 * Jitter for one piece, keyed by its position in the source text so that it is
 * stable when unrelated text changes.
 */
export function pieceJitter(r: RealismSettings, paragraph: number, offset: number): Jitter {
  const rng = createRng(r.seed, 'piece', paragraph, offset)
  return {
    rotation: rng.soft() * r.rotation * REALISM_LIMITS.rotationRad,
    dy: rng.soft() * r.baselineWobble * REALISM_LIMITS.wobble * 0.5,
    scale: 1 + rng.soft() * r.sizeVariation * REALISM_LIMITS.size,
    spacing: rng.soft() * r.spacingVariation * REALISM_LIMITS.spacing,
    alpha: 1 - rng.next() * r.inkVariation * REALISM_LIMITS.inkFade,
    // Drawn last so adding it didn't change any existing seed's output.
    variant: rng.next(),
  }
}

/**
 * A slow, smooth drift of the baseline across a line, the way a hand wanders
 * on paper. Returns an offset (× font size) at horizontal position `x`.
 */
export function lineDrift(r: RealismSettings, page: number, line: number): (x: number, fontSize: number) => number {
  const rng = createRng(r.seed, 'line', page, line)
  const amp = r.baselineWobble * REALISM_LIMITS.wobble
  const phase = rng.next() * Math.PI * 2
  const wavelength = 6 + rng.next() * 6 // in font sizes
  const slope = rng.signed() * amp * 0.6 // whole-line tilt over ~20 font sizes
  return (x, fontSize) => {
    const t = x / fontSize
    return amp * 0.7 * Math.sin((t / wavelength) * Math.PI * 2 + phase) + (slope * t) / 20
  }
}
