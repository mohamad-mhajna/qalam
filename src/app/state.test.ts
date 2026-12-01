import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../engine/defaults'
import { en } from '../i18n/en'
import { he } from '../i18n/he'
import { reducer, type AppState } from './state'

const base: AppState = { text: en.sampleText, textEdited: false, uiLang: 'en', settings: DEFAULT_SETTINGS }

describe('app reducer', () => {
  it('swaps the sample text with the UI language until the user types', () => {
    const switched = reducer(base, { type: 'setUiLang', lang: 'he' })
    expect(switched.text).toBe(he.sampleText)

    const typed = reducer(base, { type: 'setText', text: 'mine' })
    expect(reducer(typed, { type: 'setUiLang', lang: 'he' }).text).toBe('mine')
  })

  it('resets realism but keeps the seed', () => {
    const tweaked = reducer(base, { type: 'setRealism', patch: { rotation: 1, seed: 'abc' } })
    const reset = reducer(tweaked, { type: 'resetRealism' })
    expect(reset.settings.realism).toEqual({ ...DEFAULT_SETTINGS.realism, seed: 'abc' })
  })

  it('sets a font for one script only', () => {
    const next = reducer(base, { type: 'setFont', script: 'hebrew', fontId: 'amatic-sc' })
    expect(next.settings.typography.fonts).toEqual({ ...DEFAULT_SETTINGS.typography.fonts, hebrew: 'amatic-sc' })
  })
})
