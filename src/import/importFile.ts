import { docxToText } from './docx'

export type ImportProblem = 'unsupported' | 'legacyDoc' | 'tooLarge' | 'unreadable' | 'empty' | 'scannedPdf' | 'lockedPdf'

export class ImportError extends Error {
  readonly problem: ImportProblem
  constructor(problem: ImportProblem) {
    super(problem)
    this.problem = problem
  }
}

const MAX_FILE_BYTES = 30 * 1024 * 1024

/** File types the "Open file" button accepts. */
export const IMPORT_ACCEPT = '.docx,.pdf,.txt,.md,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** Reads a Word (.docx), PDF or plain-text file into the text box's contents. */
export async function readTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase()
  if (file.size > MAX_FILE_BYTES) throw new ImportError('tooLarge')
  let text: string
  if (name.endsWith('.docx')) {
    try {
      text = await docxToText(new Uint8Array(await file.arrayBuffer()))
    } catch {
      throw new ImportError('unreadable')
    }
  } else if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const { pdfToText, PdfError } = await import('./pdf')
    try {
      text = await pdfToText(new Uint8Array(await file.arrayBuffer()))
    } catch (err) {
      if (err instanceof PdfError) throw new ImportError(err.reason === 'password' ? 'lockedPdf' : 'scannedPdf')
      throw new ImportError('unreadable')
    }
  } else if (name.endsWith('.txt') || name.endsWith('.md') || file.type === 'text/plain') {
    text = (await file.text()).replace(/^﻿/, '')
  } else if (name.endsWith('.doc') || name.endsWith('.rtf') || name.endsWith('.odt')) {
    throw new ImportError('legacyDoc')
  } else {
    throw new ImportError('unsupported')
  }
  if (text.trim() === '') throw new ImportError('empty')
  return text
}
