import { DEFAULT_FONTS } from '../../fonts/catalog'
import { getGlyphSource, registerGlyphSource, unregisterGlyphSource } from '../../fonts/registry'
import { scriptOf, type Script } from '../../engine/script'
import { HandwritingGlyphSource, type LoadedGlyph } from '../HandwritingGlyphSource'
import type { HandwritingSet } from '../types'
import { handwritingDb } from './db'

export interface HandwritingSummary {
  id: string
  /** Glyph-source id used in font settings. */
  fontId: string
  name: string
  /** Scripts with enough letters to write in. */
  scripts: Script[]
  /** Scripts with at least one letter (offered in the font menus). */
  partialScripts: Script[]
  glyphCount: number
}

interface Snapshot {
  status: 'loading' | 'ready'
  sets: HandwritingSummary[]
}

export const fontIdFor = (setId: string) => `hw:${setId}`

/** A script counts as covered once at least half of its letters were written. */
const COVERAGE: Partial<Record<Script, number>> = { hebrew: 14, latin: 26 }

function summarize(set: HandwritingSet): HandwritingSummary {
  const perScript = new Map<Script, Set<string>>()
  for (const g of set.glyphs) {
    const s = scriptOf(g.char)
    if (!s) continue
    if (!perScript.has(s)) perScript.set(s, new Set())
    perScript.get(s)!.add(g.char)
  }
  const scripts = [...perScript].filter(([s, chars]) => chars.size >= (COVERAGE[s] ?? Infinity)).map(([s]) => s)
  return {
    id: set.id,
    fontId: fontIdFor(set.id),
    name: set.name,
    scripts,
    partialScripts: [...perScript.keys()],
    glyphCount: set.glyphs.length,
  }
}

async function buildSource(set: HandwritingSet): Promise<HandwritingGlyphSource> {
  const glyphs: LoadedGlyph[] = await Promise.all(
    set.glyphs.map(async ({ png, ...meta }) => ({ meta, image: await createImageBitmap(png) })),
  )
  const fallback = (char: string) => getGlyphSource(DEFAULT_FONTS[scriptOf(char) ?? 'latin'])
  return new HandwritingGlyphSource(fontIdFor(set.id), set.spacingEm, glyphs, fallback)
}

/**
 * The user's saved handwriting sets: persisted in IndexedDB, registered as
 * glyph sources, and observable from React via `useSyncExternalStore`.
 */
class HandwritingStore {
  private sets = new Map<string, HandwritingSet>()
  private snapshot: Snapshot = { status: 'loading', sets: [] }
  private listeners = new Set<() => void>()
  private initPromise: Promise<void> | null = null

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = () => this.snapshot

  private emit(status: Snapshot['status'] = 'ready') {
    const sets = [...this.sets.values()].sort((a, b) => b.createdAt - a.createdAt).map(summarize)
    this.snapshot = { status, sets }
    for (const l of this.listeners) l()
  }

  init(): Promise<void> {
    this.initPromise ??= (async () => {
      try {
        const stored = await handwritingDb.all()
        await Promise.all(stored.map((set) => this.activate(set)))
      } catch (err) {
        // IndexedDB can be unavailable (some private modes); everything still works for this session.
        console.warn('Qalam: could not load saved handwriting', err)
      }
      this.emit('ready')
    })()
    return this.initPromise
  }

  private async activate(set: HandwritingSet) {
    registerGlyphSource(await buildSource(set))
    this.sets.set(set.id, set)
  }

  get(id: string): HandwritingSet | undefined {
    return this.sets.get(id)
  }

  async save(set: HandwritingSet): Promise<HandwritingSummary> {
    await this.activate(set)
    try {
      await handwritingDb.put(set)
    } catch (err) {
      console.warn('Qalam: handwriting kept for this session only', err)
    }
    this.emit()
    return summarize(set)
  }

  async remove(id: string): Promise<void> {
    this.sets.delete(id)
    unregisterGlyphSource(fontIdFor(id))
    try {
      await handwritingDb.remove(id)
    } catch {
      // nothing persisted, nothing to delete
    }
    this.emit()
  }
}

export const handwritingStore = new HandwritingStore()
