import { DEFAULT_SETTINGS } from '../engine/defaults'
import type { Script } from '../engine/script'
import type { DocumentSettings, PaperSettings, RealismSettings, TypographySettings } from '../engine/settings'
import { ar } from '../i18n/ar'
import { detectUiLanguage, type UiLanguage } from '../i18n/context'
import { en } from '../i18n/en'
import { he } from '../i18n/he'

export interface AppState {
  text: string
  /** Once the user types, we stop swapping in the sample text when the UI language changes. */
  textEdited: boolean
  uiLang: UiLanguage
  settings: DocumentSettings
}

export type Action =
  | { type: 'setText'; text: string }
  | { type: 'setUiLang'; lang: UiLanguage }
  | { type: 'setRealism'; patch: Partial<RealismSettings> }
  | { type: 'resetRealism' }
  | { type: 'setPaper'; patch: Partial<PaperSettings> }
  | { type: 'setTypography'; patch: Partial<Omit<TypographySettings, 'fonts'>> }
  | { type: 'setFont'; script: Script; fontId: string }
  | { type: 'setInk'; color: string }

const samples: Record<UiLanguage, string> = { en: en.sampleText, he: he.sampleText, ar: ar.sampleText }

export function reducer(state: AppState, action: Action): AppState {
  const s = state.settings
  switch (action.type) {
    case 'setText':
      return { ...state, text: action.text, textEdited: true }
    case 'setUiLang':
      return {
        ...state,
        uiLang: action.lang,
        text: state.textEdited ? state.text : samples[action.lang],
      }
    case 'setRealism':
      return { ...state, settings: { ...s, realism: { ...s.realism, ...action.patch } } }
    case 'resetRealism':
      return { ...state, settings: { ...s, realism: { ...DEFAULT_SETTINGS.realism, seed: s.realism.seed } } }
    case 'setPaper':
      return { ...state, settings: { ...s, paper: { ...s.paper, ...action.patch } } }
    case 'setTypography':
      return { ...state, settings: { ...s, typography: { ...s.typography, ...action.patch } } }
    case 'setFont':
      return {
        ...state,
        settings: {
          ...s,
          typography: { ...s.typography, fonts: { ...s.typography.fonts, [action.script]: action.fontId } },
        },
      }
    case 'setInk':
      return { ...state, settings: { ...s, ink: { color: action.color } } }
  }
}

const STORAGE_KEY = 'qalam:v1'

/** Restores the last session, merging over defaults so new settings fields get sane values. */
export function loadInitialState(): AppState {
  const uiLang = detectUiLanguage()
  const fresh: AppState = { text: samples[uiLang], textEdited: false, uiLang, settings: DEFAULT_SETTINGS }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fresh
    const saved = JSON.parse(raw) as Partial<AppState>
    const d = DEFAULT_SETTINGS
    const ss = saved.settings
    return {
      uiLang: saved.uiLang ?? fresh.uiLang,
      textEdited: saved.textEdited ?? false,
      text: saved.textEdited && typeof saved.text === 'string' ? saved.text : samples[saved.uiLang ?? uiLang],
      settings: {
        realism: { ...d.realism, ...ss?.realism },
        paper: { ...d.paper, ...ss?.paper },
        typography: {
          ...d.typography,
          ...ss?.typography,
          fonts: { ...d.typography.fonts, ...ss?.typography?.fonts },
        },
        ink: { ...d.ink, ...ss?.ink },
      },
    }
  } catch {
    return fresh
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private mode / storage full: the app still works, it just won't remember.
  }
}
