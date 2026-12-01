import bidiFactory from 'bidi-js'

const bidi = bidiFactory()

export interface ParagraphBidi {
  /** Embedding level per UTF-16 code unit (odd = right-to-left). */
  levels: Uint8Array
  /** Base level of the paragraph: 0 = LTR, 1 = RTL. Auto-detected from the first strong character. */
  baseLevel: number
}

/** Runs the Unicode Bidirectional Algorithm (UAX #9) over one paragraph. */
export function analyzeParagraph(text: string): ParagraphBidi {
  const { levels, paragraphs } = bidi.getEmbeddingLevels(text)
  return { levels, baseLevel: paragraphs[0]?.level ?? 0 }
}

/** Mirrored form of a bracket-like character drawn right-to-left, e.g. "(" → ")". */
export function mirror(ch: string): string {
  return bidi.getMirroredCharacter(ch) ?? ch
}

/**
 * Rule L2 of UAX #9: from the highest level down to the lowest odd level,
 * reverse every maximal sequence of items at that level or higher.
 * Returns a new array in visual (left-to-right) order.
 */
export function reorderVisually<T>(items: readonly T[], levelOf: (item: T) => number): T[] {
  const out = items.slice()
  if (out.length === 0) return out
  let max = 0
  let minOdd = Infinity
  for (const it of out) {
    const l = levelOf(it)
    if (l > max) max = l
    if (l % 2 === 1 && l < minOdd) minOdd = l
  }
  for (let level = max; level >= minOdd; level--) {
    let i = 0
    while (i < out.length) {
      if (levelOf(out[i]) >= level) {
        let j = i
        while (j + 1 < out.length && levelOf(out[j + 1]) >= level) j++
        reverse(out, i, j)
        i = j + 1
      } else i++
    }
  }
  return out
}

function reverse<T>(a: T[], i: number, j: number): void {
  while (i < j) {
    const t = a[i]
    a[i++] = a[j]
    a[j--] = t
  }
}
