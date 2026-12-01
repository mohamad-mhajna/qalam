import type { SheetDefinition, TemplateSlot } from '../types'

const HEBREW_LETTERS = 'אבגדהוזחטיכךלמםנןסעפףצץקרשת'
const LATIN_LOWER = 'abcdefghijklmnopqrstuvwxyz'
const LATIN_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const DIGITS = '0123456789'
const COMMON_PUNCTUATION = '.,!?-:"\'()'
const EXTRA_SYMBOLS = ';@&%+=/*#'

/** Letters are written twice so repeated letters don't look stamped. */
const twice = (chars: string): TemplateSlot[] => [...chars].flatMap((char) => [{ char }, { char }])
const once = (chars: string): TemplateSlot[] => [...chars].map((char) => ({ char }))

export const SHEETS: readonly SheetDefinition[] = [
  { index: 1, key: 'hebrew', slots: [...twice(HEBREW_LETTERS), ...once(COMMON_PUNCTUATION)] },
  { index: 2, key: 'latinLower', slots: [...twice(LATIN_LOWER), ...once(COMMON_PUNCTUATION)] },
  { index: 3, key: 'latinUpper', slots: [...once(LATIN_UPPER), ...once(DIGITS), ...once(EXTRA_SYMBOLS)] },
]

export function sheetByIndex(index: number): SheetDefinition | undefined {
  return SHEETS.find((s) => s.index === index)
}

/** Characters whose ink legitimately goes below the baseline. */
const DESCENDERS = new Set([...'gjpqyךןףץק', ',', ';', '(', ')', '/'])
/** Characters that float above the baseline (dash, quotes, operators…). */
const FLOATING = new Set([...'-"\'*+=@#%&~^'])

/** Whether the bottom of this character's ink marks the baseline. */
export function sitsOnBaseline(char: string): boolean {
  return !DESCENDERS.has(char) && !FLOATING.has(char)
}

/** Characters used to measure how big someone writes (no ascenders/descenders). */
export const SIZE_REFERENCE = new Set([...'acemnorsuvwxzאבגדהוחטכמםנסעפצרשת'])
