import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { layoutDocument, type DocumentLayout } from '../engine/layout'
import type { DocumentSettings } from '../engine/settings'
import { ensureFontsLoaded, getGlyphSource } from '../fonts/registry'

/**
 * Lays out the document once the fonts it needs are available, and again
 * whenever a new font subset arrives. Typing is deferred so the textarea
 * never waits on layout.
 */
export function useDocumentLayout(text: string, settings: DocumentSettings): { layout: DocumentLayout | null } {
  const deferredText = useDeferredValue(text)
  const deferredSettings = useDeferredValue(settings)
  const [fontVersion, setFontVersion] = useState(0)
  const [ready, setReady] = useState(false)
  const fontIds = Object.values(deferredSettings.typography.fonts).join(',')

  useEffect(() => {
    // No cancellation on purpose: a load that finishes after the text changed
    // still invalidates cached measurements, so it must still bump the version.
    void ensureFontsLoaded(fontIds.split(','), deferredText + ' ').then((changed) => {
      setReady(true)
      if (changed) setFontVersion((v) => v + 1)
    })
  }, [deferredText, fontIds])

  const layout = useMemo(() => {
    void fontVersion // newly loaded glyphs change measurements, so they must invalidate the layout
    return ready ? layoutDocument(deferredText, deferredSettings, getGlyphSource) : null
  }, [ready, deferredText, deferredSettings, fontVersion])
  return { layout }
}
