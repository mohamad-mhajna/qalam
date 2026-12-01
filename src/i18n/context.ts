import { createContext, useContext } from 'react'
import { en, type Dictionary } from './en'

export type UiLanguage = 'en' | 'he' | 'ar'

export const UI_LANGUAGES: ReadonlyArray<{ code: UiLanguage; label: string; dir: 'ltr' | 'rtl' }> = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'he', label: 'עברית', dir: 'rtl' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
]

export type Translate = (key: keyof Dictionary, vars?: Record<string, string | number>) => string

export const I18nContext = createContext<{ lang: UiLanguage; t: Translate }>({
  lang: 'en',
  t: (key) => en[key],
})

export const useI18n = () => useContext(I18nContext)

export function detectUiLanguage(): UiLanguage {
  const nav = typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'en'
  return nav === 'he' || nav === 'iw' ? 'he' : nav === 'ar' ? 'ar' : 'en'
}
