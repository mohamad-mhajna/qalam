import { pdfItemsToText, type PdfTextItem } from './pdfText'

export class PdfError extends Error {
  readonly reason: 'password' | 'noText'
  constructor(reason: 'password' | 'noText') {
    super(reason)
    this.reason = reason
  }
}

const MAX_PAGES = 200

/** Extracts the text of a PDF. pdf.js is loaded only the first time a PDF is opened. */
export async function pdfToText(data: Uint8Array): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data })
  try {
    let doc
    try {
      doc = await task.promise
    } catch (err) {
      if (err instanceof pdfjs.PasswordException) throw new PdfError('password')
      throw err
    }
    const pages: PdfTextItem[][] = []
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      const items: PdfTextItem[] = []
      for (const item of content.items) {
        if (!('str' in item)) continue
        const [a, b, , , x, y] = item.transform as number[]
        // Skip rotated text (watermarks, vertical labels).
        if (Math.abs(b) > Math.abs(a) * 0.1) continue
        items.push({ str: item.str, x, y, w: item.width, h: item.height || Math.abs(a) })
      }
      pages.push(items)
      page.cleanup()
    }
    const text = pdfItemsToText(pages)
    if (text.trim() === '') throw new PdfError('noText')
    return text
  } finally {
    void task.destroy()
  }
}
