import { describe, expect, it } from 'vitest'
import { ar } from './ar'
import { en } from './en'
import { he } from './he'

describe('translations', () => {
  it.each([
    ['he', he],
    ['ar', ar],
  ])('%s has every key filled in', (_, dict) => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(dict[key], key).toBeTruthy()
    }
  })

  it('keeps placeholders', () => {
    for (const dict of [he, ar]) expect(dict.pageOf).toMatch(/\{n\}.*\{total\}|\{total\}.*\{n\}/)
  })
})
