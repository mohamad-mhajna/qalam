import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import type { HandwritingGlyph, ScannedPngGlyph } from '../../handwriting/types'
import { useI18n } from '../../i18n/context'
import { Icon } from '../Icon'

export interface GlyphEdit {
  removed: boolean
  /** Baseline correction in em; positive raises the letter. */
  nudgeEm: number
}

interface Item {
  source: ScannedPngGlyph
  /** Normalised position/size for display. */
  glyph: Pick<HandwritingGlyph, 'widthEm' | 'heightEm' | 'baselineEm'>
}

/** Pixels per em in the review grid. */
const EM = 54
const NUDGE = 0.03

export function GlyphReview({
  items,
  edits,
  onEdit,
}: {
  items: Item[]
  edits: Map<ScannedPngGlyph, GlyphEdit>
  onEdit: (source: ScannedPngGlyph, edit: GlyphEdit) => void
}) {
  const { t } = useI18n()
  const urls = useMemo(() => new Map(items.map((i) => [i.source, URL.createObjectURL(i.source.png)])), [items])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])

  return (
    <div className="glyph-grid">
      {items.map(({ source, glyph }) => {
        const edit = edits.get(source) ?? { removed: false, nudgeEm: 0 }
        return (
          <div key={urls.get(source)} className={`glyph-tile ${edit.removed ? 'removed' : ''}`}>
            <button
              type="button"
              className="glyph-face"
              aria-pressed={!edit.removed}
              aria-label={source.char}
              onClick={() => onEdit(source, { ...edit, removed: !edit.removed })}
            >
              <span className="glyph-char">{source.char}</span>
              <img
                src={urls.get(source)}
                alt=""
                style={{
                  top: `calc(var(--glyph-baseline) - ${glyph.baselineEm * EM}px)`,
                  width: glyph.widthEm * EM,
                  height: glyph.heightEm * EM,
                }}
              />
            </button>
            <div className="glyph-nudge">
              <button type="button" aria-label={t('hwRaise')} disabled={edit.removed} onClick={() => onEdit(source, { ...edit, nudgeEm: edit.nudgeEm + NUDGE })}>
                <Icon as={ArrowUp} />
              </button>
              <button type="button" aria-label={t('hwLower')} disabled={edit.removed} onClick={() => onEdit(source, { ...edit, nudgeEm: edit.nudgeEm - NUDGE })}>
                <Icon as={ArrowDown} />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
