import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from './defaults'
import { letterForm, NO_SHAPE, pieceJitter, type LetterForm } from './realism'
import { shiftRows } from './warp'

const FLAT: LetterForm = { bend: 0, bendWaves: 1, bendPhase: 0, weight: 0, weightAngle: 0, fade: 0, fadeAngle: 0 }

/** A W×H image with one opaque column at `col`. */
function column(W: number, H: number, col: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) px.set([10, 20, 30, 255], (y * W + col) * 4)
  return px
}

const alphaAt = (px: Uint8ClampedArray, W: number, x: number, y: number) => px[(y * W + x) * 4 + 3]

describe('shiftRows', () => {
  it('copies the letter unchanged when the form is flat', () => {
    const src = column(8, 4, 3)
    const dst = new Uint8ClampedArray(src.length)
    shiftRows(src, dst, 8, 4, FLAT, 10)
    expect(dst).toEqual(src)
  })

  it('bends rows sideways by different amounts', () => {
    const W = 20
    const H = 8
    const src = column(W, H, 10)
    const dst = new Uint8ClampedArray(src.length)
    // Quarter wave: rows near the bottom shift further right than rows at the top.
    shiftRows(src, dst, W, H, { ...FLAT, bend: 0.3, bendWaves: 0.25 }, 10)
    const centre = (y: number) => {
      let sum = 0
      let mass = 0
      for (let x = 0; x < W; x++) {
        sum += x * alphaAt(dst, W, x, y)
        mass += alphaAt(dst, W, x, y)
      }
      return sum / mass
    }
    expect(centre(H - 1)).toBeGreaterThan(centre(0) + 1)
    // Ink is moved, not lost.
    expect([...Array(H).keys()].every((y) => Math.abs([...Array(W).keys()].reduce((s, x) => s + alphaAt(dst, W, x, y), 0) - 255) <= 1)).toBe(true)
  })

  it('thins the ink towards one side', () => {
    const W = 10
    const src = new Uint8ClampedArray(W * 4).fill(255)
    const dst = new Uint8ClampedArray(src.length)
    shiftRows(src, dst, W, 1, { ...FLAT, fade: 0.5, fadeAngle: 0 }, 10)
    expect(alphaAt(dst, W, 0, 0)).toBeGreaterThan(alphaAt(dst, W, W - 1, 0) + 80)
    expect(alphaAt(dst, W, W - 1, 0)).toBeGreaterThanOrEqual(127)
  })
})

describe('letter shape jitter', () => {
  const r = DEFAULT_SETTINGS.realism

  it('leaves every other kind of jitter as it was', () => {
    const off = pieceJitter({ ...r, shapeVariation: 0 }, 2, 7)
    const on = pieceJitter({ ...r, shapeVariation: 1 }, 2, 7)
    expect(off.shape).toBe(NO_SHAPE)
    expect({ ...on, shape: null }).toEqual({ ...off, shape: null })
    expect(on.shape.slant).not.toBe(0)
  })

  it('gives each letter several distinct, reproducible forms', () => {
    const forms = [0, 1, 2].map((i) => letterForm(r, 'caveat|e', i))
    expect(letterForm(r, 'caveat|e', 1)).toEqual(forms[1])
    expect(new Set(forms.map((f) => f.bend)).size).toBe(3)
    expect(letterForm({ ...r, shapeVariation: 0 }, 'caveat|e', 0).bend).toBe(0)
  })
})
