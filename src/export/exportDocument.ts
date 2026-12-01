import type { DocumentLayout } from '../engine/layout'
import { PAGE_HEIGHT_MM, PAGE_WIDTH_MM } from '../engine/geometry'
import { createPageCanvas, drawPage } from '../engine/render'
import type { DocumentSettings } from '../engine/settings'
import { getGlyphSource } from '../fonts/registry'

export type ExportFormat = 'png' | 'pdf'

/** Page-pixel → output-pixel factor. 3× A4 ≈ 288 dpi. */
export const EXPORT_SCALES = { standard: 2, high: 3 } as const
export type ExportQuality = keyof typeof EXPORT_SCALES

function renderPage(doc: DocumentLayout, index: number, settings: DocumentSettings, scale: number) {
  const canvas = createPageCanvas(doc, scale)
  drawPage(canvas.getContext('2d')!, doc, index, settings, getGlyphSource, scale)
  return canvas
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), type, quality),
  )
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const pageCount = (doc: DocumentLayout) => Math.max(1, doc.pages.length)

/** One PNG, or a .zip of PNGs when the document has several pages. */
export async function exportPng(doc: DocumentLayout, settings: DocumentSettings, quality: ExportQuality) {
  const scale = EXPORT_SCALES[quality]
  const count = pageCount(doc)
  if (count === 1) {
    download(await toBlob(renderPage(doc, 0, settings, scale), 'image/png'), 'qalam.png')
    return
  }
  const { zipSync } = await import('fflate')
  const files: Record<string, [Uint8Array, { level: 0 }]> = {}
  for (let i = 0; i < count; i++) {
    const blob = await toBlob(renderPage(doc, i, settings, scale), 'image/png')
    const name = `qalam-page-${String(i + 1).padStart(2, '0')}.png`
    files[name] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }] // PNG is already compressed
  }
  const zip = zipSync(files)
  download(new Blob([zip.buffer as ArrayBuffer], { type: 'application/zip' }), 'qalam-pages.zip')
}

/** All pages in one A4 PDF. jsPDF is loaded on demand to keep the initial bundle small. */
export async function exportPdf(doc: DocumentLayout, settings: DocumentSettings, quality: ExportQuality) {
  const { jsPDF } = await import('jspdf')
  const scale = EXPORT_SCALES[quality]
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  pdf.setProperties({ title: 'Qalam handwriting', creator: 'Qalam' })
  for (let i = 0; i < pageCount(doc); i++) {
    if (i > 0) pdf.addPage('a4', 'portrait')
    // Encode JPEG ourselves: handing jsPDF the canvas embeds a much larger image.
    // Quality 0.9 keeps ink edges clean while keeping a page to a few hundred KB.
    const jpeg = renderPage(doc, i, settings, scale).toDataURL('image/jpeg', 0.9)
    pdf.addImage(jpeg, 'JPEG', 0, 0, PAGE_WIDTH_MM, PAGE_HEIGHT_MM)
  }
  download(pdf.output('blob'), 'qalam.pdf')
}
