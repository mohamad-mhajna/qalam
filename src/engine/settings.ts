import type { Script } from './script'

/** "How human does it look" knobs. All amounts are 0..1; see `realism.ts` for the mapping to pixels. */
export interface RealismSettings {
  seed: string
  rotation: number
  baselineWobble: number
  sizeVariation: number
  spacingVariation: number
  inkVariation: number
  /** Reshapes each copy of a letter (slant, stretch, bend, pen pressure). */
  shapeVariation: number
}

export type PaperStyle = 'lined' | 'grid' | 'blank'

export interface PaperSettings {
  style: PaperStyle
  /** Distance between ruled lines, in millimetres. */
  lineSpacingMm: number
  marginTopMm: number
  marginBottomMm: number
  /** Start/end margins follow the document direction in the UI; left/right here are physical. */
  marginLeftMm: number
  marginRightMm: number
  /** Red vertical margin rule on lined paper. */
  marginRule: boolean
}

export interface TypographySettings {
  /** Handwriting size relative to the line spacing (0.5..1.2). */
  sizeRatio: number
  /** Font id per script. */
  fonts: Record<Script, string>
}

export interface InkSettings {
  color: string
}

export interface DocumentSettings {
  realism: RealismSettings
  paper: PaperSettings
  typography: TypographySettings
  ink: InkSettings
}
