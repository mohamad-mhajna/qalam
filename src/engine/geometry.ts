import type { PaperSettings, TypographySettings } from './settings'

/** A4 in CSS pixels (96 dpi). All layout happens in this coordinate space. */
export const PAGE_WIDTH = 794
export const PAGE_HEIGHT = 1123
export const PAGE_WIDTH_MM = 210
export const PAGE_HEIGHT_MM = 297

export const mmToPx = (mm: number): number => (mm * PAGE_WIDTH) / PAGE_WIDTH_MM

export interface PageGeometry {
  width: number
  height: number
  contentLeft: number
  contentRight: number
  /** Y of the first ruled line. Line k sits at `firstRule + k * lineHeight`. */
  firstRule: number
  lineHeight: number
  linesPerPage: number
  /** Handwriting sits a hair above the rule, like real writing. */
  baselineLift: number
  fontSize: number
}

export function pageGeometry(paper: PaperSettings, typography: TypographySettings): PageGeometry {
  const lineHeight = mmToPx(paper.lineSpacingMm)
  const top = mmToPx(paper.marginTopMm)
  const bottom = mmToPx(paper.marginBottomMm)
  const contentLeft = mmToPx(paper.marginLeftMm)
  const contentRight = PAGE_WIDTH - mmToPx(paper.marginRightMm)
  const linesPerPage = Math.max(1, Math.floor((PAGE_HEIGHT - top - bottom) / lineHeight))
  return {
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    contentLeft,
    contentRight: Math.max(contentLeft + 40, contentRight),
    firstRule: top + lineHeight,
    lineHeight,
    linesPerPage,
    baselineLift: lineHeight * 0.1,
    fontSize: lineHeight * typography.sizeRatio,
  }
}
