import { baselineY, boxRect, idCellRect, ID_CELL_COUNT, LABEL_STRIP_MM, MARKER_CENTERS, MARKER_SIZE_MM, SHEET_HEIGHT_MM, SHEET_WIDTH_MM } from './layout'
import { download } from '../../export/download'
import { encodeSheetId } from './sheetId'
import type { SheetDefinition } from '../types'

export interface TemplateLabels {
  title: string
  lines: string[]
  rtl: boolean
}

/**
 * Colours are chosen against the scanner's thresholds: anything the user
 * might mistake for ink (borders, guides, hints) is far lighter than 62% of
 * paper brightness, and lives outside the area where ink is read.
 */
const COLORS = {
  marker: '#000000',
  text: '#3a3a3a',
  border: '#c8c8c8',
  labelRule: '#e1e1e1',
  hint: '#9c9c9c',
  baseline: '#b9d5f5',
  midline: '#e2ecf9',
}

/** Draws a printable template page at `pxPerMm` (8 ≈ 200 dpi). */
export function renderTemplatePage(sheet: SheetDefinition, labels: TemplateLabels, pxPerMm = 8): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(SHEET_WIDTH_MM * pxPerMm)
  canvas.height = Math.round(SHEET_HEIGHT_MM * pxPerMm)
  const ctx = canvas.getContext('2d')!
  ctx.scale(pxPerMm, pxPerMm) // draw in millimetres from here on
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, SHEET_WIDTH_MM, SHEET_HEIGHT_MM)

  ctx.fillStyle = COLORS.marker
  for (const c of MARKER_CENTERS) ctx.fillRect(c.x - MARKER_SIZE_MM / 2, c.y - MARKER_SIZE_MM / 2, MARKER_SIZE_MM, MARKER_SIZE_MM)
  const bits = encodeSheetId(sheet.index)
  for (let i = 0; i < ID_CELL_COUNT; i++) {
    const r = idCellRect(i)
    if (bits[i]) ctx.fillRect(r.x, r.y, r.w, r.h)
  }

  const sans = 'system-ui, "Segoe UI", Arial, "Noto Sans Hebrew", "Noto Sans Arabic", sans-serif'
  ctx.fillStyle = COLORS.text
  ctx.direction = labels.rtl ? 'rtl' : 'ltr'
  ctx.textAlign = 'center'
  ctx.font = `600 5px ${sans}`
  ctx.fillText(labels.title, SHEET_WIDTH_MM / 2, 27)
  ctx.font = `3.2px ${sans}`
  labels.lines.forEach((line, i) => ctx.fillText(line, SHEET_WIDTH_MM / 2, 33.5 + i * 4.6))

  ctx.direction = 'ltr'
  sheet.slots.forEach((slot, i) => {
    const b = boxRect(i)
    ctx.lineWidth = 0.25
    ctx.strokeStyle = COLORS.border
    ctx.strokeRect(b.x, b.y, b.w, b.h)
    ctx.strokeStyle = COLORS.labelRule
    ctx.beginPath()
    ctx.moveTo(b.x, b.y + LABEL_STRIP_MM)
    ctx.lineTo(b.x + b.w, b.y + LABEL_STRIP_MM)
    ctx.stroke()

    ctx.fillStyle = COLORS.hint
    ctx.textAlign = 'left'
    ctx.font = `3.4px ${sans}`
    ctx.fillText(slot.char, b.x + 1.4, b.y + 3.8)

    const y = baselineY(i)
    ctx.strokeStyle = COLORS.midline
    ctx.lineWidth = 0.25
    ctx.setLineDash([0.8, 0.8])
    ctx.beginPath()
    ctx.moveTo(b.x + 1.5, y - 5)
    ctx.lineTo(b.x + b.w - 1.5, y - 5)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = COLORS.baseline
    ctx.lineWidth = 0.35
    ctx.beginPath()
    ctx.moveTo(b.x + 1.5, y)
    ctx.lineTo(b.x + b.w - 1.5, y)
    ctx.stroke()
  })
  return canvas
}

/** Builds the multi-page template PDF. */
export async function downloadTemplatePdf(
  sheets: SheetDefinition[],
  labelsFor: (sheet: SheetDefinition) => TemplateLabels,
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  pdf.setProperties({ title: 'Qalam handwriting template', creator: 'Qalam' })
  sheets.forEach((sheet, i) => {
    if (i > 0) pdf.addPage('a4', 'portrait')
    const png = renderTemplatePage(sheet, labelsFor(sheet)).toDataURL('image/png')
    pdf.addImage(png, 'PNG', 0, 0, SHEET_WIDTH_MM, SHEET_HEIGHT_MM)
  })
  download(pdf.output('blob'), 'qalam-handwriting-template.pdf')
}
