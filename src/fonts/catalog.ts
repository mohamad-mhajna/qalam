import type { Script } from '../engine/script'
import type { FontDefinition } from './types'

/**
 * Every bundled font. All are SIL Open Font License 1.1, self-hosted via
 * Fontsource (no runtime requests to Google). `metrics` were calibrated by eye
 * so each font sits on a ruled line at a similar visual size.
 */
export const FONTS: readonly FontDefinition[] = [
  {
    id: 'caveat',
    family: 'Caveat',
    label: 'Caveat',
    scripts: ['latin'],
    weight: 400,
    metrics: { scale: 1.12, baselineShift: 0 },
    credit: { designer: 'Pablo Impallari', license: 'OFL-1.1', url: 'https://fonts.google.com/specimen/Caveat' },
  },
  {
    id: 'kalam',
    family: 'Kalam',
    label: 'Kalam',
    scripts: ['latin'],
    weight: 400,
    metrics: { scale: 0.82, baselineShift: 0.04 },
    credit: { designer: 'Indian Type Foundry', license: 'OFL-1.1', url: 'https://fonts.google.com/specimen/Kalam' },
  },
  {
    id: 'indie-flower',
    family: 'Indie Flower',
    label: 'Indie Flower',
    scripts: ['latin'],
    weight: 400,
    metrics: { scale: 0.86, baselineShift: 0.02 },
    credit: { designer: 'Kimberly Geswein', license: 'OFL-1.1', url: 'https://fonts.google.com/specimen/Indie+Flower' },
  },
  {
    id: 'gveret-levin',
    family: 'Gveret Levin',
    label: 'Gveret Levin · גברת לוין',
    scripts: ['hebrew', 'latin'],
    weight: 400,
    metrics: { scale: 0.95, baselineShift: 0 },
    credit: { designer: 'Alef Alef Alef', license: 'OFL-1.1', url: 'https://fonts.google.com/specimen/Gveret+Levin' },
  },
  {
    id: 'playpen-sans-hebrew',
    family: 'Playpen Sans Hebrew',
    label: 'Playpen Sans · פלייפן',
    scripts: ['hebrew', 'latin'],
    weight: 400,
    metrics: { scale: 0.78, baselineShift: 0 },
    credit: {
      designer: 'TypeTogether',
      license: 'OFL-1.1',
      url: 'https://fonts.google.com/specimen/Playpen+Sans+Hebrew',
    },
  },
  {
    id: 'amatic-sc',
    family: 'Amatic SC',
    label: 'Amatic SC · אמטיק',
    scripts: ['hebrew', 'latin'],
    weight: 700,
    metrics: { scale: 1.1, baselineShift: 0 },
    credit: {
      designer: 'Vernon Adams, Ben Nathan (Hebrew)',
      license: 'OFL-1.1',
      url: 'https://fonts.google.com/specimen/Amatic+SC',
    },
  },
]

/** Scripts the user can pick a font for. Arabic joins this list in a later release. */
export const SUPPORTED_SCRIPTS: readonly Script[] = ['latin', 'hebrew']

export const DEFAULT_FONTS: Record<Script, string> = {
  latin: 'caveat',
  hebrew: 'gveret-levin',
  // Until an Arabic font ships, Arabic runs use the Latin font slot (and the
  // browser's system fallback for the glyphs), drawn as unbroken words.
  arabic: 'caveat',
}

export function fontsForScript(script: Script): FontDefinition[] {
  return FONTS.filter((f) => f.scripts.includes(script))
}

export function fontById(id: string): FontDefinition {
  return FONTS.find((f) => f.id === id) ?? FONTS[0]
}
