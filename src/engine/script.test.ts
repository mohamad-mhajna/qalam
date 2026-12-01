import { describe, expect, it } from 'vitest'
import { dominantScript, resolveScripts, scriptOf } from './script'

describe('script detection', () => {
  it('classifies letters', () => {
    expect(scriptOf('a')).toBe('latin')
    expect(scriptOf('é')).toBe('latin')
    expect(scriptOf('ש')).toBe('hebrew')
    expect(scriptOf('ب')).toBe('arabic')
    expect(scriptOf('1')).toBeNull()
    expect(scriptOf('!')).toBeNull()
  })

  it('finds the dominant script', () => {
    expect(dominantScript('123 שלום hi')).toBe('hebrew')
    expect(dominantScript('...')).toBe('latin')
  })

  it('gives neutrals the script of their word', () => {
    const chars = Array.from('"שלום!" (hi)')
    const scripts = resolveScripts(chars, 'latin')
    expect(scripts[0]).toBe('hebrew') // leading quote borrows from the next letter
    expect(scripts[5]).toBe('hebrew') // "!"
    expect(scripts[8]).toBe('latin') // "("
  })
})
