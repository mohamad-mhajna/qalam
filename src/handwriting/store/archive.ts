import type { HandwritingGlyph, HandwritingSet } from '../types'

/**
 * `.qalam` handwriting files: a zip holding `handwriting.json` and one PNG per
 * glyph. Imports come from strangers' files, so everything is validated and
 * size-capped before use.
 */
const FORMAT = 'qalam-handwriting'
const VERSION = 1
const MAX_FILE_BYTES = 30 * 1024 * 1024
const MAX_GLYPHS = 2000
const MAX_PNG_BYTES = 1024 * 1024

interface ArchiveGlyph extends Omit<HandwritingGlyph, 'png'> {
  file: string
}

interface ArchiveManifest {
  format: typeof FORMAT
  version: number
  name: string
  spacingEm: number
  glyphs: ArchiveGlyph[]
}

export async function exportHandwriting(set: HandwritingSet): Promise<Blob> {
  const { zipSync, strToU8 } = await import('fflate')
  const files: Record<string, Uint8Array> = {}
  const glyphs: ArchiveGlyph[] = []
  for (const [i, { png, ...meta }] of set.glyphs.entries()) {
    const file = `glyphs/${String(i).padStart(4, '0')}.png`
    files[file] = new Uint8Array(await png.arrayBuffer())
    glyphs.push({ ...meta, file })
  }
  const manifest: ArchiveManifest = { format: FORMAT, version: VERSION, name: set.name, spacingEm: set.spacingEm, glyphs }
  files['handwriting.json'] = strToU8(JSON.stringify(manifest, null, 1))
  const zip = zipSync(files, { level: 0 })
  return new Blob([zip.buffer as ArrayBuffer], { type: 'application/zip' })
}

export class InvalidHandwritingFile extends Error {}

const isNum = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

const FORMS = new Set(['isolated', 'initial', 'medial', 'final'])

export async function importHandwriting(file: Blob, newId: string): Promise<HandwritingSet> {
  if (file.size > MAX_FILE_BYTES) throw new InvalidHandwritingFile('too large')
  const { unzipSync, strFromU8 } = await import('fflate')
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(new Uint8Array(await file.arrayBuffer()))
  } catch {
    throw new InvalidHandwritingFile('not a zip')
  }
  let manifest: Partial<ArchiveManifest>
  try {
    manifest = JSON.parse(strFromU8(entries['handwriting.json'] ?? new Uint8Array()))
  } catch {
    throw new InvalidHandwritingFile('missing manifest')
  }
  if (manifest.format !== FORMAT || manifest.version !== VERSION || !Array.isArray(manifest.glyphs))
    throw new InvalidHandwritingFile('unsupported format')
  if (manifest.glyphs.length === 0 || manifest.glyphs.length > MAX_GLYPHS) throw new InvalidHandwritingFile('bad glyph count')

  const glyphs: HandwritingGlyph[] = []
  for (const g of manifest.glyphs) {
    const ok =
      typeof g.char === 'string' &&
      g.char.length > 0 &&
      g.char.length <= 8 &&
      (g.form === undefined || FORMS.has(g.form)) &&
      isNum(g.variant, 0, 50) &&
      isNum(g.widthEm, 0, 5) &&
      isNum(g.heightEm, 0, 5) &&
      isNum(g.baselineEm, -5, 5) &&
      typeof g.file === 'string'
    const bytes = ok ? entries[g.file] : undefined
    if (!ok || !bytes || bytes.length > MAX_PNG_BYTES) throw new InvalidHandwritingFile('bad glyph entry')
    glyphs.push({
      char: g.char,
      form: g.form,
      variant: g.variant,
      widthEm: g.widthEm,
      heightEm: g.heightEm,
      baselineEm: g.baselineEm,
      png: new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'image/png' }),
    })
  }
  return {
    id: newId,
    name: typeof manifest.name === 'string' ? manifest.name.slice(0, 60) : 'Imported handwriting',
    createdAt: Date.now(),
    spacingEm: isNum(manifest.spacingEm, 0, 1) ? manifest.spacingEm : 0.05,
    glyphs,
  }
}
