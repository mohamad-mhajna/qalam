/**
 * Geometry of a template sheet, in millimetres on A4. Shared by the PDF
 * generator and the scanner, so they can never disagree.
 */
export interface Point {
  x: number
  y: number
}
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const SHEET_WIDTH_MM = 210
export const SHEET_HEIGHT_MM = 297

export const MARKER_SIZE_MM = 8
const MARKER_CENTER_INSET_MM = 12

/** Corner marker centres, clockwise from top-left. */
export const MARKER_CENTERS: readonly Point[] = [
  { x: MARKER_CENTER_INSET_MM, y: MARKER_CENTER_INSET_MM },
  { x: SHEET_WIDTH_MM - MARKER_CENTER_INSET_MM, y: MARKER_CENTER_INSET_MM },
  { x: SHEET_WIDTH_MM - MARKER_CENTER_INSET_MM, y: SHEET_HEIGHT_MM - MARKER_CENTER_INSET_MM },
  { x: MARKER_CENTER_INSET_MM, y: SHEET_HEIGHT_MM - MARKER_CENTER_INSET_MM },
]

export const ID_CELL_COUNT = 10
const ID_CELL_MM = 4
const ID_GAP_MM = 1
const ID_TOP_MM = 10
const ID_LEFT_MM = (SHEET_WIDTH_MM - (ID_CELL_COUNT * ID_CELL_MM + (ID_CELL_COUNT - 1) * ID_GAP_MM)) / 2

export function idCellRect(i: number): Rect {
  return { x: ID_LEFT_MM + i * (ID_CELL_MM + ID_GAP_MM), y: ID_TOP_MM, w: ID_CELL_MM, h: ID_CELL_MM }
}

/** A blank strip under the ID row, used to measure the paper's brightness. */
export const PAPER_SAMPLE_RECT: Rect = { x: ID_LEFT_MM, y: ID_TOP_MM + ID_CELL_MM + 2, w: 49, h: 3 }

export const GRID_COLUMNS = 9
export const BOX_WIDTH_MM = 20
export const BOX_HEIGHT_MM = 26
const GRID_LEFT_MM = (SHEET_WIDTH_MM - GRID_COLUMNS * BOX_WIDTH_MM) / 2
export const GRID_TOP_MM = 46
/** Height of the strip at the top of each box that shows which character to write. */
export const LABEL_STRIP_MM = 5
/** Baseline guide, measured from the top of the box. */
const BASELINE_FROM_BOX_TOP_MM = 18.5
/** How far inside the box border we look for ink (keeps the printed border out). */
const INK_INSET_MM = 1.2

export function boxRect(slot: number): Rect {
  const col = slot % GRID_COLUMNS
  const row = Math.floor(slot / GRID_COLUMNS)
  return { x: GRID_LEFT_MM + col * BOX_WIDTH_MM, y: GRID_TOP_MM + row * BOX_HEIGHT_MM, w: BOX_WIDTH_MM, h: BOX_HEIGHT_MM }
}

/** The part of a box where the user writes. */
export function writingRect(slot: number): Rect {
  const b = boxRect(slot)
  return {
    x: b.x + INK_INSET_MM,
    y: b.y + LABEL_STRIP_MM + INK_INSET_MM / 2,
    w: b.w - 2 * INK_INSET_MM,
    h: b.h - LABEL_STRIP_MM - INK_INSET_MM * 1.5,
  }
}

export function baselineY(slot: number): number {
  return boxRect(slot).y + BASELINE_FROM_BOX_TOP_MM
}
