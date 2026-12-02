import { describe, expect, it } from 'vitest'
import { pdfItemsToText, type PdfTextItem } from './pdfText'

const item = (str: string, x: number, y: number, w: number, h = 11): PdfTextItem => ({ str, x, y, w, h })

// Positions taken from a right-to-left Word document exported to PDF by LibreOffice.
const hebrewPage: PdfTextItem[] = [
  item('סיכום שיעור', 443.9, 683, 78.2, 14),
  item('', 99, 667.1, 0, 0), // end-of-line marker
  item('היום למדנו על', 454.8, 667.1, 67.1),
  item('React', 426.3, 667.1, 25),
  item('ו-', 416, 667.1, 7),
  item('TypeScript', 367.6, 667.1, 48.3),
  item('בשיעור מספר', 300.3, 667.1, 63.8),
  item('3', 289.6, 667.1, 7),
  item(', והתחלנו לבנות אפליקציה שהופכת', 122, 667.1, 167.6),
  item('טקסט מוקלד לכתב יד אמיתי. זו פסקה ארוכה', 99, 652.3, 422.6),
  item('את החיבור מחדש.', 380.8, 637.5, 141.2),
  item('שורה קצרה', 466.6, 612.9, 55.4),
  item('', 522.1, 588.1, 4.5),
  item('נקודה ראשונה', 436.3, 588.1, 67.8),
  item('', 522.1, 573.5, 4.5),
  item('נקודה שנייה עם', 430.2, 573.5, 73.8),
  item('English', 393, 573.5, 33.6),
]

describe('pdfItemsToText', () => {
  it('rebuilds right-to-left lines, joins wrapped lines and keeps bullets', () => {
    expect(pdfItemsToText([hebrewPage]).split('\n')).toEqual([
      'סיכום שיעור',
      'היום למדנו על React ו-TypeScript בשיעור מספר 3, והתחלנו לבנות אפליקציה שהופכת טקסט מוקלד לכתב יד אמיתי. זו פסקה ארוכה את החיבור מחדש.',
      'שורה קצרה',
      '• נקודה ראשונה',
      '• נקודה שנייה עם English',
    ])
  })

  it('keeps multi-piece English runs in order inside a Hebrew line', () => {
    const page = [
      item('שלום', 480, 700, 40),
      item('hello', 400, 700, 25),
      item('world', 430, 700, 25),
      item('עולם', 100, 700, 240),
      item('שורה מלאה שנייה', 100, 685, 420),
    ]
    // The last line is right-aligned, so the paragraph is right-to-left.
    expect(pdfItemsToText([[...page, item('סוף', 490, 670, 30)]])).toBe('שלום hello world עולם שורה מלאה שנייה סוף')
  })

  it('joins wrapped English lines, undoes hyphenation and splits on paragraph gaps', () => {
    const page = [
      item('A long paragraph that wraps onto the next line and uses a hyphen-', 90, 700, 420),
      item('ated word here, then ends with a short line', 90, 685.5, 420),
      item('right here.', 90, 671, 60),
      item('Next paragraph.', 90, 646.5, 90),
      item('Title', 200, 760, 60, 18),
    ]
    expect(pdfItemsToText([page])).toBe(
      'Title\nA long paragraph that wraps onto the next line and uses a hyphenated word here, then ends with a short line right here.\nNext paragraph.',
    )
  })

  it('adds spaces between pieces that are visibly apart, not inside words', () => {
    const page = [item('Name:', 90, 700, 29.5), item('Moha', 126, 700, 26), item('mad', 152, 700, 20)]
    expect(pdfItemsToText([page])).toBe('Name: Mohamad')
  })

  it('continues a paragraph across a page break and returns nothing for empty pages', () => {
    const full = 'x'.repeat(60)
    const p1 = [item(full, 90, 700, 420), item(full, 90, 685, 420)]
    const p2 = [item('continued.', 90, 760, 60)]
    expect(pdfItemsToText([p1, [], p2])).toBe(`${full} ${full} continued.`)
    expect(pdfItemsToText([[item(' ', 90, 700, 3)]])).toBe('')
  })
})
