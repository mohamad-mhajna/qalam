import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { layoutDocument, type DocumentLayout } from '../engine/layout'
import type { DocumentSettings } from '../engine/settings'
import { DEFAULT_FONTS } from '../fonts/catalog'
import { ensureFontsLoaded, getGlyphSource } from '../fonts/registry'
import { resolveFonts } from '../fonts/resolveFonts'
import { useHandwriting } from '../handwriting/store/useHandwriting'

/**
 * Lays out the document once the fonts it needs are available, and again
 * whenever a new font subset arrives. Typing is deferred so the textarea
 * never waits on layout.
 */
export function useDocumentLayout(
  text: string,
  settings: DocumentSettings,
): { layout: DocumentLayout | null; settings: DocumentSettings } {
  const handwriting = useHandwriting()
  const deferredText = useDeferredValue(text)
  const requested = useDeferredValue(settings)
  // Once saved handwriting has loaded, any font id that doesn't exist (a deleted set) falls back.
  const deferredSettings = useMemo(
    () =>
      handwriting.status === 'ready'
        ? { ...requested, typography: { ...requested.typography, fonts: resolveFonts(requested.typography.fonts) } }
        : requested,
    [requested, handwriting],
  )
  const [fontVersion, setFontVersion] = useState(0)
  const [fontsReady, setFontsReady] = useState(false)
  const ready = fontsReady && handwriting.status === 'ready'
  // Handwriting falls back to the default fonts for characters it lacks, so those always load.
  const fontIds = [...Object.values(deferredSettings.typography.fonts), ...Object.values(DEFAULT_FONTS)].join(',')

  useEffect(() => {
    // No cancellation on purpose: a load that finishes after the text changed
    // still invalidates cached measurements, so it must still bump the version.
    void ensureFontsLoaded(fontIds.split(','), deferredText + ' ').then((changed) => {
      setFontsReady(true)
      if (changed) setFontVersion((v) => v + 1)
    })
  }, [deferredText, fontIds])

  const layout = useMemo(() => {
    void fontVersion // newly loaded glyphs change measurements, so they must invalidate the layout
    return ready ? layoutDocument(deferredText, deferredSettings, getGlyphSource) : null
  }, [ready, deferredText, deferredSettings, fontVersion])
  return { layout, settings: deferredSettings }
}
