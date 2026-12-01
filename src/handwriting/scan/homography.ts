import type { Point } from '../template/layout'

/** 3×3 projective transform, row-major, with h[8] = 1. */
export type Homography = Float64Array

/**
 * Solves for H such that H·src ≈ dst for exactly four point pairs
 * (direct linear transform, 8 equations, Gaussian elimination).
 */
export function solveHomography(src: readonly Point[], dst: readonly Point[]): Homography {
  if (src.length !== 4 || dst.length !== 4) throw new Error('homography needs 4 point pairs')
  const A: number[][] = []
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i]
    const { x: u, y: v } = dst[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  }
  const n = 8
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r
    if (Math.abs(A[pivot][col]) < 1e-12) throw new Error('degenerate point configuration')
    ;[A[col], A[pivot]] = [A[pivot], A[col]]
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = A[r][col] / A[col][col]
      for (let k = col; k <= n; k++) A[r][k] -= f * A[col][k]
    }
  }
  const h = new Float64Array(9)
  for (let i = 0; i < n; i++) h[i] = A[i][n] / A[i][i]
  h[8] = 1
  return h
}

export function applyHomography(h: Homography, x: number, y: number): Point {
  const w = h[6] * x + h[7] * y + h[8]
  return { x: (h[0] * x + h[1] * y + h[2]) / w, y: (h[3] * x + h[4] * y + h[5]) / w }
}
