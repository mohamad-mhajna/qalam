import { DEFAULT_FONTS } from '../fonts/catalog'
import type { DocumentSettings } from './settings'

export const INK_PRESETS = {
  blue: '#1d3a8a',
  black: '#1c1c1e',
} as const

export const DEFAULT_SETTINGS: DocumentSettings = {
  realism: {
    seed: 'qalam',
    rotation: 0.35,
    baselineWobble: 0.4,
    sizeVariation: 0.35,
    spacingVariation: 0.3,
    inkVariation: 0.35,
    shapeVariation: 0.6,
  },
  paper: {
    style: 'lined',
    lineSpacingMm: 9,
    marginTopMm: 22,
    marginBottomMm: 15,
    marginLeftMm: 22,
    marginRightMm: 15,
    marginRule: true,
  },
  typography: {
    sizeRatio: 0.85,
    fonts: { ...DEFAULT_FONTS },
  },
  ink: { color: INK_PRESETS.blue },
}
