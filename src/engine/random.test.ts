import { describe, expect, it } from 'vitest'
import { createRng, hash } from './random'

describe('random', () => {
  it('is deterministic for the same keys', () => {
    const a = createRng('seed', 1, 2)
    const b = createRng('seed', 1, 2)
    for (let i = 0; i < 10; i++) expect(a.next()).toBe(b.next())
  })

  it('differs for different keys', () => {
    expect(createRng('seed', 1).next()).not.toBe(createRng('seed', 2).next())
    expect(hash('ab', 'c')).not.toBe(hash('a', 'bc'))
  })

  it('stays within range', () => {
    const r = createRng('range')
    for (let i = 0; i < 1000; i++) {
      const n = r.next()
      const s = r.signed()
      const soft = r.soft()
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(1)
      expect(s).toBeGreaterThanOrEqual(-1)
      expect(s).toBeLessThan(1)
      expect(Math.abs(soft)).toBeLessThanOrEqual(1)
    }
  })
})
