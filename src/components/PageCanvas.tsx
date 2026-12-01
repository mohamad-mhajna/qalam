import { useEffect, useRef, useState } from 'react'
import type { DocumentLayout } from '../engine/layout'
import { drawPage } from '../engine/render'
import type { DocumentSettings } from '../engine/settings'
import { getGlyphSource } from '../fonts/registry'

interface Props {
  doc: DocumentLayout
  index: number
  settings: DocumentSettings
  label: string
}

/** One page, redrawn at the element's real pixel size so it stays crisp at any zoom. */
export function PageCanvas({ doc, index, settings, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [cssWidth, setCssWidth] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setCssWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || cssWidth === 0) return
    const scale = (cssWidth * (window.devicePixelRatio || 1)) / doc.geometry.width
    canvas.width = Math.round(doc.geometry.width * scale)
    canvas.height = Math.round(doc.geometry.height * scale)
    drawPage(canvas.getContext('2d')!, doc, index, settings, getGlyphSource, scale)
  }, [doc, index, settings, cssWidth])

  return <canvas ref={ref} className="page" role="img" aria-label={label} />
}
