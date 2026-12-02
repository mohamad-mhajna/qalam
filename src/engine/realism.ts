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
  /** How this copy of the letter is reshaped, so repeated letters never look stamped. */
  shape: ShapeJitter
}

/** How one copy of a letter is reshaped. Cheap transforms applied when it is placed. */
export interface ShapeJitter {
  /** Extra slant, as a shear factor (tan of the angle). Positive leans right. */
  slant: number
  /** Width and height multipliers. */
  stretchX: number
  stretchY: number
  /** 0..1, picks one of the letter's pre-drawn forms (see `letterForm`). */
  form: number
}

/**
 * One drawn form of a letter: a smooth bend of its strokes, pen pressure and
 * ink thinning. Each letter gets a few of these per seed; copies of the letter
 * pick one. Distances are multiples of the font size.
 */
export interface LetterForm {
  /** Sideways bend of the strokes: amplitude, waves per letter height, phase. */
  bend: number
  bendWaves: number
  bendPhase: number
  /** Pen pressure: how far (× font size) extra passes of the stroke are offset, and in which direction. */
  weight: number
  weightAngle: number
  /** How much the ink thins out across the letter (0..1), and in which direction. */
  fade: number
  fadeAngle: number
}

/** How many distinct forms each letter gets. */
export const FORMS_PER_LETTER = 6

/** Upper bounds reached when a slider is at 100%. */
export const REALISM_LIMITS = {
  rotationRad: (7 * Math.PI) / 180,
  wobble: 0.09,
  size: 0.16,
  spacing: 0.09,
  inkFade: 0.4,
  slant: 0.2,
  stretch: 0.16,
  bend: 0.08,
  weight: 0.018,
  fade: 0.4,
} as const

export const NO_SHAPE: ShapeJitter = { slant: 0, stretchX: 1, stretchY: 1, form: 0 }

export const NO_JITTER: Jitter = { rotation: 0, dy: 0, scale: 1, spacing: 0, alpha: 1, variant: 0, shape: NO_SHAPE }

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
    shape: shapeJitter(rng, r.shapeVariation ?? 0),
  }
}

/** Drawn after every other field, so existing seeds keep their positions and sizes. */
function shapeJitter(rng: ReturnType<typeof createRng>, amount: number): ShapeJitter {
  if (amount <= 0) return NO_SHAPE
  return {
    slant: rng.soft() * amount * REALISM_LIMITS.slant,
    stretchX: 1 + rng.soft() * amount * REALISM_LIMITS.stretch,
    stretchY: 1 + rng.soft() * amount * REALISM_LIMITS.stretch * 0.6,
    form: rng.next(),
  }
}

/** Form `index` of a letter (`key` names the font and text), for this seed and amount. */
export function letterForm(r: RealismSettings, key: string, index: number): LetterForm {
  const rng = createRng(r.seed, 'form', key, index)
  const amount = r.shapeVariation ?? 0
  const tau = Math.PI * 2
  return {
    bend: rng.soft() * amount * REALISM_LIMITS.bend,
    bendWaves: 0.5 + rng.next(),
    bendPhase: rng.next() * tau,
    weight: rng.next() * amount * REALISM_LIMITS.weight,
    weightAngle: rng.next() * tau,
    fade: rng.next() * amount * REALISM_LIMITS.fade,
    fadeAngle: rng.next() * tau,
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
