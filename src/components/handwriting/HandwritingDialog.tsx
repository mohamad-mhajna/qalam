import { Camera, Check, CircleAlert, Download, FileUp, ImageUp, LoaderCircle, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { download } from '../../export/download'
import { normalizeGlyphs } from '../../handwriting/normalize'
import { scanPhoto } from '../../handwriting/scan/client'
import { exportHandwriting, importHandwriting } from '../../handwriting/store/archive'
import { handwritingStore, type HandwritingSummary } from '../../handwriting/store/handwritingStore'
import { useHandwriting } from '../../handwriting/store/useHandwriting'
import { downloadTemplatePdf } from '../../handwriting/template/renderTemplate'
import { SHEETS } from '../../handwriting/template/sheets'
import type { HandwritingGlyph, ScannedPngGlyph, SheetDefinition } from '../../handwriting/types'
import { useI18n, UI_LANGUAGES } from '../../i18n/context'
import type { Dictionary } from '../../i18n/en'
import { Icon } from '../Icon'
import { Slider } from '../ui'
import { GlyphReview, type GlyphEdit } from './GlyphReview'

const SHEET_LABEL: Record<SheetDefinition['key'], keyof Dictionary> = {
  hebrew: 'hwSheetHebrew',
  latinLower: 'hwSheetLatinLower',
  latinUpper: 'hwSheetLatinUpper',
}

const ERROR_LABEL = {
  noMarkers: 'hwErrorNoMarkers',
  noSheetId: 'hwErrorNoSheetId',
  unknownSheet: 'hwErrorUnknownSheet',
  unreadable: 'hwErrorUnreadable',
} as const

interface ScanStatus {
  key: number
  text: string
  state: 'busy' | 'ok' | 'error'
}

interface Props {
  open: boolean
  onClose: () => void
  /** Called after a set is saved or chosen, so the app can switch fonts to it. */
  onUse: (summary: HandwritingSummary) => void
}

const newId = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 12)

export function HandwritingDialog({ open, onClose, onUse }: Props) {
  const { t, lang } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const { sets } = useHandwriting()

  const [chosenSheets, setChosenSheets] = useState<Set<number>>(() => new Set(SHEETS.map((s) => s.index)))
  const [scans, setScans] = useState<Map<number, ScannedPngGlyph[]>>(new Map())
  const [statuses, setStatuses] = useState<ScanStatus[]>([])
  const [edits, setEdits] = useState<Map<ScannedPngGlyph, GlyphEdit>>(new Map())
  const [name, setName] = useState('')
  const [spacing, setSpacing] = useState(0.05)
  const [saving, setSaving] = useState(false)
  const [importError, setImportError] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const sheetName = (s: SheetDefinition) => t(SHEET_LABEL[s.key])

  const downloadTemplate = () => {
    const rtl = UI_LANGUAGES.find((l) => l.code === lang)?.dir === 'rtl'
    void downloadTemplatePdf(
      SHEETS.filter((s) => chosenSheets.has(s.index)),
      (sheet) => ({
        title: t('hwTemplateTitle', { sheet: sheetName(sheet) }),
        lines: [t('hwTemplateLine1'), t('hwTemplateLine2')],
        rtl,
      }),
    )
  }

  const onPhotos = async (files: FileList | null) => {
    if (!files) return
    for (const file of Array.from(files)) {
      const key = Math.random()
      setStatuses((s) => [...s, { key, text: t('hwScanning', { file: file.name }), state: 'busy' }])
      const result = await scanPhoto(file)
      const update = (text: string, state: ScanStatus['state']) =>
        setStatuses((s) => s.map((x) => (x.key === key ? { ...x, text, state } : x)))
      if (!result.ok) {
        update(t(ERROR_LABEL[result.error], { file: file.name }), 'error')
        continue
      }
      const sheet = SHEETS.find((s) => s.index === result.sheetIndex)!
      // A re-photographed page replaces the earlier photo of the same page.
      setScans((prev) => new Map(prev).set(result.sheetIndex, result.glyphs))
      update(t('hwScanOk', { sheet: sheetName(sheet), count: result.glyphs.length }), 'ok')
    }
  }

  const scanned = useMemo(
    () => SHEETS.flatMap((s) => scans.get(s.index) ?? []),
    [scans],
  )

  const preview = useMemo(() => normalizeGlyphs(scanned), [scanned])

  const draft: Array<{ source: ScannedPngGlyph; glyph: HandwritingGlyph }> = useMemo(() => {
    const kept = scanned.filter((g) => !edits.get(g)?.removed)
    return normalizeGlyphs(kept).map((g, i) => ({
      source: kept[i],
      glyph: {
        char: g.char,
        form: g.form,
        variant: g.variant,
        widthEm: g.widthEm,
        heightEm: g.heightEm,
        baselineEm: g.baselineEm + (edits.get(kept[i])?.nudgeEm ?? 0),
        png: g.png,
      },
    }))
  }, [scanned, edits])

  const save = async () => {
    setSaving(true)
    try {
      const summary = await handwritingStore.save({
        id: newId(),
        name: name.trim() || t('hwDefaultName'),
        createdAt: Date.now(),
        spacingEm: spacing,
        glyphs: draft.map((d) => d.glyph),
      })
      onUse(summary)
      setScans(new Map())
      setEdits(new Map())
      setStatuses([])
      setName('')
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const onImport = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setImportError(false)
    try {
      const summary = await handwritingStore.save(await importHandwriting(file, newId()))
      onUse(summary)
    } catch {
      setImportError(true)
    }
  }

  const onExport = async (id: string) => {
    const set = handwritingStore.get(id)
    if (set) download(await exportHandwriting(set), `${set.name.replace(/[^\p{L}\p{N}_-]+/gu, '-')}.qalam`)
  }

  const onDelete = (s: HandwritingSummary) => {
    if (window.confirm(t('hwDeleteConfirm', { name: s.name }))) void handwritingStore.remove(s.id)
  }

  return (
    <dialog ref={ref} className="hw-dialog" onClose={onClose} onCancel={onClose}>
      <header className="hw-header">
        <h2>{t('hwTitle')}</h2>
        <button type="button" className="btn ghost" onClick={onClose}>
          <Icon as={X} />
          {t('hwClose')}
        </button>
      </header>
      <p className="hw-intro">{t('hwIntro')}</p>

      <section className="hw-step">
        <h3>{t('hwStep1')}</h3>
        <p className="hint">{t('hwStep1Hint')}</p>
        <div className="hw-sheets">
          {SHEETS.map((s) => (
            <label key={s.index} className="toggle">
              <input
                type="checkbox"
                checked={chosenSheets.has(s.index)}
                onChange={(e) => {
                  const next = new Set(chosenSheets)
                  if (e.target.checked) next.add(s.index)
                  else next.delete(s.index)
                  setChosenSheets(next)
                }}
              />
              <span>{sheetName(s)}</span>
            </label>
          ))}
        </div>
        <button type="button" className="btn" disabled={chosenSheets.size === 0} onClick={downloadTemplate}>
          <Icon as={Download} />
          {t('hwDownloadTemplate')}
        </button>
      </section>

      <section className="hw-step">
        <h3>{t('hwStep2')}</h3>
        <p className="hint">{t('hwStep2Hint')}</p>
        <div className="hw-upload">
          <label className="btn">
            <Icon as={ImageUp} />
            {t('hwChoosePhotos')}
            <input type="file" accept="image/*" multiple hidden onChange={(e) => void onPhotos(e.target.files).then(() => (e.target.value = ''))} />
          </label>
          <label className="btn ghost hw-camera">
            <Icon as={Camera} />
            {t('hwTakePhoto')}
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void onPhotos(e.target.files).then(() => (e.target.value = ''))} />
          </label>
        </div>
        {statuses.length > 0 && (
          <ul className="hw-status" aria-live="polite">
            {statuses.map((s) => (
              <li key={s.key} className={s.state}>
                <Icon as={s.state === 'ok' ? Check : s.state === 'error' ? CircleAlert : LoaderCircle} />
                {s.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      {scanned.length > 0 && (
        <section className="hw-step">
          <h3>{t('hwStep3')}</h3>
          <p className="hint">{t('hwReviewHint')}</p>
          <GlyphReview
            items={scanned.map((source, i) => ({
              source,
              // Left-out letters still show (faded), positioned as if kept.
              glyph: draft.find((d) => d.source === source)?.glyph ?? preview[i],
            }))}
            edits={edits}
            onEdit={(source, edit) => setEdits((prev) => new Map(prev).set(source, edit))}
          />
          <div className="hw-save-row">
            <div className="field">
              <label htmlFor="hw-name">{t('hwName')}</label>
              <input id="hw-name" type="text" value={name} placeholder={t('hwDefaultName')} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </div>
            <Slider label={t('hwSpacing')} value={spacing} min={0} max={0.4} step={0.01} format={(v) => v.toFixed(2)} onChange={setSpacing} />
          </div>
          <button type="button" className="btn primary" disabled={saving || draft.length === 0} onClick={() => void save()}>
            {saving ? t('hwSaving') : t('hwSave')}
          </button>
        </section>
      )}

      <section className="hw-step">
        <h3>{t('hwSaved')}</h3>
        {sets.length === 0 ? (
          <p className="hint">{t('hwNone')}</p>
        ) : (
          <ul className="hw-saved">
            {sets.map((s) => (
              <li key={s.id}>
                <span className="hw-saved-name">
                  <bdi>{s.name}</bdi> <small>{t('hwGlyphCount', { count: s.glyphCount })}</small>
                </span>
                <span className="hw-saved-actions">
                  <button type="button" className="btn" onClick={() => (onUse(s), onClose())}>
                    {t('hwUse')}
                  </button>
                  <button type="button" className="btn ghost" onClick={() => void onExport(s.id)}>
                    {t('hwExport')}
                  </button>
                  <button type="button" className="btn ghost danger" onClick={() => onDelete(s)}>
                    {t('hwDelete')}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <label className="btn ghost">
          <Icon as={FileUp} />
          {t('hwImport')}
          <input type="file" accept=".qalam,application/zip" hidden onChange={(e) => void onImport(e.target.files).then(() => (e.target.value = ''))} />
        </label>
        {importError && <p className="error-text">{t('hwImportError')}</p>}
      </section>
    </dialog>
  )
}
