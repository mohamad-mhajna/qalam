/** Writing systems Qalam knows how to lay out. */
export type Script = 'latin' | 'hebrew' | 'arabic'

/** `null` = script-neutral (digits, punctuation, spaces, symbols). */
export function scriptOf(ch: string): Script | null {
  const cp = ch.codePointAt(0) ?? 0
  if ((cp >= 0x0590 && cp <= 0x05ff) || (cp >= 0xfb1d && cp <= 0xfb4f)) return 'hebrew'
  if (
    (cp >= 0x0600 && cp <= 0x06ff) ||
    (cp >= 0x0750 && cp <= 0x077f) ||
    (cp >= 0x0870 && cp <= 0x08ff) ||
    (cp >= 0xfb50 && cp <= 0xfdff) ||
    (cp >= 0xfe70 && cp <= 0xfeff)
  ) {
    // Arabic digits and punctuation are neutral, like their Latin counterparts.
    if ((cp >= 0x0660 && cp <= 0x0669) || cp === 0x060c || cp === 0x061b || cp === 0x061f) return null
    return 'arabic'
  }
  if (/\p{L}/u.test(ch)) return 'latin'
  return null
}

/** First strong script in the text, or `fallback`. */
export function dominantScript(text: string, fallback: Script = 'latin'): Script {
  for (const ch of text) {
    const s = scriptOf(ch)
    if (s) return s
  }
  return fallback
}

/**
 * Assigns a script to every code point. Neutral characters take the script of
 * the nearest preceding strong character in the same word, else the next one,
 * else the paragraph's dominant script — so "שלום!" draws the "!" with the
 * Hebrew font and "(hello)" draws the parens with the Latin one.
 */
export function resolveScripts(chars: string[], paragraphScript: Script): Script[] {
  const raw = chars.map(scriptOf)
  const out: Script[] = new Array(chars.length)
  let prev: Script | null = null
  for (let i = 0; i < chars.length; i++) {
    if (/\s/u.test(chars[i])) prev = null
    if (raw[i]) prev = raw[i]
    out[i] = prev ?? paragraphScript
  }
  // second pass: leading neutrals in a word borrow from the following strong char
  let next: Script | null = null
  for (let i = chars.length - 1; i >= 0; i--) {
    if (/\s/u.test(chars[i])) next = null
    if (raw[i]) next = raw[i]
    else if (next && !hasStrongBefore(raw, chars, i)) out[i] = next
  }
  return out
}

function hasStrongBefore(raw: Array<Script | null>, chars: string[], i: number): boolean {
  for (let j = i - 1; j >= 0 && !/\s/u.test(chars[j]); j--) if (raw[j]) return true
  return false
}
