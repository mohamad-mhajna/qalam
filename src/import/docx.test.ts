import { describe, expect, it } from 'vitest'
import { docxToText, documentXmlToText, DocxError, parseNumbering, parseStyleNumbering } from './docx'

const doc = (body: string) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`
const p = (inner: string, pPr = '') => `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${inner}</w:p>`
const r = (text: string) => `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`

describe('documentXmlToText', () => {
  it('joins runs and keeps one line per paragraph', () => {
    expect(documentXmlToText(doc(p(r('שלום ') + r('world')) + p(r('second'))))).toBe('שלום world\nsecond')
  })

  it('keeps empty paragraphs between text but drops trailing ones', () => {
    expect(documentXmlToText(doc(p(r('a')) + '<w:p/>' + p('') + p(r('b')) + p('') + '<w:p/>'))).toBe('a\n\n\nb')
  })

  it('converts tabs, line breaks and entities', () => {
    const xml = doc(p(`${r('A')}<w:r><w:tab/></w:r>${r('B &amp; C &lt;3 &#1488;')}<w:r><w:br/></w:r>${r('next')}`))
    expect(documentXmlToText(xml)).toBe('A\tB & C <3 א\nnext')
  })

  it('ignores tab-stop definitions in paragraph properties', () => {
    expect(documentXmlToText(doc(p(r('x'), '<w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs>')))).toBe('x')
  })

  it('marks list items with a bullet', () => {
    expect(documentXmlToText(doc(p(r('item'), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')))).toBe('• item')
  })

  const numbering = parseNumbering(
    '<w:numbering>' +
      '<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>' +
      '<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/></w:lvl>' +
      '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>' +
      '<w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="none"/></w:lvl></w:abstractNum>' +
      '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>' +
      '<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>' +
      '<w:num w:numId="3"><w:abstractNumId w:val="2"/></w:num>' +
      '</w:numbering>',
  )
  const num = (id: number, lvl = 0) => `<w:numPr><w:ilvl w:val="${lvl}"/><w:numId w:val="${id}"/></w:numPr>`

  it('numbers ordered lists and restarts nested levels', () => {
    const xml = doc(
      p(r('one'), num(2)) + p(r('sub'), num(2, 1)) + p(r('sub2'), num(2, 1)) + p(r('two'), num(2)) + p(r('sub again'), num(2, 1)),
    )
    expect(documentXmlToText(xml, { numbering })).toBe('1. one\n  1. sub\n  2. sub2\n2. two\n  1. sub again')
  })

  it('uses list formats from styles, and ignores numbering whose format is "none"', () => {
    const styles = parseStyleNumbering(
      '<w:styles><w:style w:styleId="ListBullet"><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr></w:style>' +
        '<w:style w:styleId="Heading1"><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr></w:pPr></w:style></w:styles>',
    )
    const xml = doc(p(r('Title'), '<w:pStyle w:val="Heading1"/>') + p(r('x'), '<w:pStyle w:val="ListBullet"/>'))
    expect(documentXmlToText(xml, { styles, numbering })).toBe('Title\n• x')
  })

  it('treats numId 0 as "not a list"', () => {
    expect(documentXmlToText(doc(p(r('plain'), num(0))), { numbering })).toBe('plain')
  })

  it('skips deleted tracked changes and field codes', () => {
    const xml = doc(
      p(`${r('kept')}<w:del><w:r><w:delText>gone</w:delText></w:r></w:del><w:r><w:instrText> PAGE </w:instrText></w:r>`),
    )
    expect(documentXmlToText(xml)).toBe('kept')
  })

  it('puts table cells on their own lines', () => {
    const cell = (t: string) => `<w:tc>${p(r(t))}</w:tc>`
    expect(documentXmlToText(doc(`<w:tbl><w:tr>${cell('a')}${cell('b')}</w:tr></w:tbl>`))).toBe('a\nb')
  })
})

describe('docxToText', () => {
  it('reads the body out of a zipped .docx', async () => {
    const { zipSync, strToU8 } = await import('fflate')
    const zip = zipSync({
      '[Content_Types].xml': strToU8('<Types/>'),
      'word/document.xml': strToU8(doc(p(r('Hello')) + p(r('עולם')))),
    })
    expect(await docxToText(zip)).toBe('Hello\nעולם')
  })

  it('rejects files that are not .docx', async () => {
    await expect(docxToText(new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(DocxError)
  })
})
