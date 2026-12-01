import { useEffect, useMemo, type ReactNode } from 'react'
import { ar } from './ar'
import { I18nContext, UI_LANGUAGES, type Translate, type UiLanguage } from './context'
import { en, type Dictionary } from './en'
import { he } from './he'

const dictionaries: Record<UiLanguage, Dictionary> = { en, he, ar }

export function I18nProvider({ lang, children }: { lang: UiLanguage; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = UI_LANGUAGES.find((l) => l.code === lang)!.dir
  }, [lang])

  const value = useMemo(() => {
    const dict = dictionaries[lang]
    const t: Translate = (key, vars) => {
      let s = dict[key] ?? en[key]
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v))
      return s
    }
    return { lang, t }
  }, [lang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
