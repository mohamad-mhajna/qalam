/** One cell on a template sheet: the character to write, and which copy of it. */
export interface TemplateSlot {
  char: string
  /**
   * Contextual form, for scripts whose letters change shape by position.
   * Unused for Hebrew/Latin; Arabic sheets will fill it in.
   */
  form?: 'isolated' | 'initial' | 'medial' | 'final'
}

export interface SheetDefinition {
  /** 0..7, encoded on the printed sheet so photos can be identified in any order. */
  index: number
  key: 'hebrew' | 'latinLower' | 'latinUpper'
  slots: TemplateSlot[]
}

/** Measurements of a glyph cut out of a photo, before normalisation. Millimetres. */
export interface ScannedMetrics {
  char: string
  form?: TemplateSlot['form']
  widthMm: number
  heightMm: number
  /** Distance from the printed baseline guide down to the bottom of the ink (negative = above). */
  bottomBelowGuideMm: number
}

export interface ScannedGlyph extends ScannedMetrics {
  /** Alpha mask, row-major, 0..255. */
  mask: Uint8ClampedArray
  maskWidth: number
  maskHeight: number
}

/** What the scan worker hands back: measurements plus the ink as a PNG. */
export interface ScannedPngGlyph extends ScannedMetrics {
  png: Blob
}

/** A stored, size-normalised glyph. Distances in em (1 em = the font size). */
export interface HandwritingGlyph {
  char: string
  form?: TemplateSlot['form']
  /** Which copy of this character (0 = first). */
  variant: number
  widthEm: number
  heightEm: number
  /** Distance from the top of the image down to the baseline. */
  baselineEm: number
  /** PNG of the alpha mask (black ink on transparent). */
  png: Blob
}

/** A complete handwriting, as saved in IndexedDB and in `.qalam` files. */
export interface HandwritingSet {
  id: string
  name: string
  createdAt: number
  /** Extra space between letters, in em. */
  spacingEm: number
  glyphs: HandwritingGlyph[]
}
