import { describe, expect, it } from 'vitest'
import type { HandwritingSet } from '../types'
import { exportHandwriting, importHandwriting, InvalidHandwritingFile } from './archive'

const png = new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' })
const set: HandwritingSet = {
  id: 'a',
  name: 'Mine',
  createdAt: 1,
  spacingEm: 0.12,
  glyphs: [
    { char: 'א', variant: 0, widthEm: 0.4, heightEm: 0.45, baselineEm: 0.45, png },
    { char: 'א', variant: 1, widthEm: 0.42, heightEm: 0.44, baselineEm: 0.44, png },
  ],
}

describe('.qalam archive', () => {
  it('round-trips a handwriting set', async () => {
    const back = await importHandwriting(await exportHandwriting(set), 'b')
    expect(back.id).toBe('b')
    expect(back.name).toBe('Mine')
    expect(back.spacingEm).toBe(0.12)
    const meta = (g: HandwritingSet['glyphs'][number]) => ({ ...g, png: undefined })
    expect(back.glyphs.map(meta)).toEqual(set.glyphs.map(meta))
    expect(new Uint8Array(await back.glyphs[0].png.arrayBuffer())).toEqual(new Uint8Array(await png.arrayBuffer()))
  })

  it('rejects files that are not handwriting archives', async () => {
    await expect(importHandwriting(new Blob(['hello']), 'x')).rejects.toBeInstanceOf(InvalidHandwritingFile)
    const { zipSync, strToU8 } = await import('fflate')
    const evil = zipSync({ 'handwriting.json': strToU8(JSON.stringify({ format: 'qalam-handwriting', version: 1, glyphs: [{ char: 'a', variant: 0, widthEm: 1e9, heightEm: 1, baselineEm: 1, file: 'x' }] })) })
    await expect(importHandwriting(new Blob([evil.buffer as ArrayBuffer]), 'x')).rejects.toBeInstanceOf(InvalidHandwritingFile)
  })
})
