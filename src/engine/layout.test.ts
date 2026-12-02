import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from './defaults'
import { layoutDocument, MIN_WORD_GAP_EM } from './layout'
import type { DocumentSettings } from './settings'
import { fakeSource } from './testing'

const calm: DocumentSettings = {
  ...DEFAULT_SETTINGS,
  realism: { seed: 's', rotation: 0, baselineWobble: 0, sizeVariation: 0, spacingVariation: 0, inkVariation: 0, shapeVariation: 0 },
}
const layout = (text: string, s: DocumentSettings = calm) => layoutDocument(text, s, () => fakeSource)
const visualText = (text: string, line = 0) =>
  layout(text)
    .pages[0].lines[line].pieces.map((p) => p.text)
    .join('')

describe('layoutDocument — direction', () => {
  it('keeps LTR text in order and left-aligned', () => {
    const doc = layout('hello world')
    const line = doc.pages[0].lines[0]
    expect(line.rtl).toBe(false)
    expect(line.pieces[0].x).toBeCloseTo(doc.geometry.contentLeft)
    expect(visualText('hello world')).toBe('hello world')
  })

  it('reverses Hebrew into visual order and right-aligns it', () => {
    const doc = layout('שלום')
    const line = doc.pages[0].lines[0]
    expect(line.rtl).toBe(true)
    expect(visualText('שלום')).toBe('םולש')
    const last = line.pieces.at(-1)!
    expect(last.x + last.advance).toBeCloseTo(doc.geometry.contentRight)
  })

  it('keeps an English word readable inside a Hebrew sentence', () => {
    // logical: "אני אוהב React מאוד" → visual (LTR reading of the screen)
    expect(visualText('אני אוהב React מאוד')).toBe('דואמ React בהוא ינא')
  })

  it('keeps a Hebrew word right-to-left inside an English sentence', () => {
    expect(visualText('I said שלום today')).toBe('I said םולש today')
  })

  it('keeps numbers left-to-right in Hebrew text', () => {
    expect(visualText('יש לי 120 ספרים')).toBe('םירפס 120 יל שי')
  })

  it('mirrors brackets in right-to-left runs', () => {
    expect(visualText('(שלום)')).toBe('(םולש)')
  })

  it('detects direction per paragraph', () => {
    const doc = layout('Hello\nשלום')
    expect(doc.pages[0].lines.map((l) => l.rtl)).toEqual([false, true])
    expect(doc.rtl).toBe(false)
  })

  it('assigns fonts by script', () => {
    const pieces = layout('a ב').pages[0].lines[0].pieces
    const fonts = Object.fromEntries(pieces.filter((p) => !p.isSpace).map((p) => [p.text, p.fontId]))
    expect(fonts).toEqual({ a: calm.typography.fonts.latin, ב: calm.typography.fonts.hebrew })
  })
})

describe('layoutDocument — word spacing', () => {
  const noisy: DocumentSettings = {
    ...DEFAULT_SETTINGS,
    realism: { ...DEFAULT_SETTINGS.realism, spacingVariation: 1 },
  }
  // A font whose space is far narrower than its letters, like many handwriting fonts.
  const narrowSpace = { ...fakeSource, measure: (t: string, size: number) => (t === ' ' ? size * 0.1 : fakeSource.measure(t, size)) }

  it('keeps word gaps clearly wider than a cramped font space, even at max variation', () => {
    const doc = layoutDocument('שלום עולם זה כתב היד שלי '.repeat(4), noisy, () => narrowSpace)
    const gaps = doc.pages[0].lines.flatMap((l) => l.pieces.filter((p) => p.isSpace).map((p) => p.advance / doc.geometry.fontSize))
    expect(gaps.length).toBeGreaterThan(5)
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(MIN_WORD_GAP_EM * 0.8 - 1e-9)
  })
})

describe('layoutDocument — wrapping and pages', () => {
  it('wraps long paragraphs without exceeding the content box', () => {
    const doc = layout('lorem ipsum dolor sit amet '.repeat(20))
    const lines = doc.pages[0].lines
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) {
      const last = line.pieces.at(-1)!
      expect(last.x + last.advance).toBeLessThanOrEqual(doc.geometry.contentRight + 0.001)
      expect(line.pieces[0].isSpace).toBe(false)
      expect(last.isSpace).toBe(false)
    }
  })

  it('breaks a word longer than the line', () => {
    const doc = layout('x'.repeat(200))
    expect(doc.pages[0].lines.length).toBeGreaterThan(1)
  })

  it('flows onto new pages', () => {
    const doc = layout('line\n'.repeat(80))
    expect(doc.pages.length).toBeGreaterThan(1)
    expect(doc.pages[0].lines.length).toBe(doc.geometry.linesPerPage)
    expect(doc.pages[1].lines[0].index).toBe(0)
  })

  it('aligns baselines to the ruled lines', () => {
    const doc = layout('a\nb')
    const [l0, l1] = doc.pages[0].lines
    expect(l1.baseline - l0.baseline).toBeCloseTo(doc.geometry.lineHeight)
  })

  it('keeps empty paragraphs as blank lines', () => {
    expect(layout('a\n\nb').pages[0].lines.length).toBe(3)
  })
})

describe('layoutDocument — randomness', () => {
  const noisy: DocumentSettings = { ...DEFAULT_SETTINGS, realism: { ...DEFAULT_SETTINGS.realism, seed: 'one' } }

  it('is reproducible for the same seed', () => {
    expect(layout('hello שלום', noisy)).toEqual(layout('hello שלום', noisy))
  })

  it('changes with the seed', () => {
    const other = { ...noisy, realism: { ...noisy.realism, seed: 'two' } }
    expect(layout('hello', noisy)).not.toEqual(layout('hello', other))
  })

  it('does not reshuffle earlier paragraphs when later text changes', () => {
    const a = layout('first paragraph\nsecond', noisy).pages[0].lines[0]
    const b = layout('first paragraph\nsomething else entirely', noisy).pages[0].lines[0]
    expect(a).toEqual(b)
  })
})
