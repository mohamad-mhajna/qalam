import { ID_CELL_COUNT } from './layout'

/**
 * The row of squares printed at the top of a template:
 *
 *   [1 0] [v1 v0 s2 s1 s0] [parity] [1 1]
 *
 * The payload holds a 2-bit template version and a 3-bit sheet index. The
 * frame is asymmetric (1-0 … 1-1), so the pattern never validates when read
 * backwards; with the parity bit, any single misread square is caught too.
 */
export const TEMPLATE_VERSION = 1

export function encodeSheetId(sheetIndex: number, version = TEMPLATE_VERSION): boolean[] {
  const payload = ((version & 0b11) << 3) | (sheetIndex & 0b111)
  const bits = Array.from({ length: 5 }, (_, i) => ((payload >> (4 - i)) & 1) === 1)
  const parity = bits.filter(Boolean).length % 2 === 1
  const cells = [true, false, ...bits, parity, true, true]
  if (cells.length !== ID_CELL_COUNT) throw new Error('sheet id layout mismatch')
  return cells
}

export function decodeSheetId(cells: boolean[]): { sheetIndex: number; version: number } | null {
  if (cells.length !== ID_CELL_COUNT) return null
  if (!cells[0] || cells[1] || !cells[8] || !cells[9]) return null
  const bits = cells.slice(2, 7)
  if ((bits.filter(Boolean).length % 2 === 1) !== cells[7]) return null
  const payload = bits.reduce((acc, b) => (acc << 1) | (b ? 1 : 0), 0)
  return { version: payload >> 3, sheetIndex: payload & 0b111 }
}
