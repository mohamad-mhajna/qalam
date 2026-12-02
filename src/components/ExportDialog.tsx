import { Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { DocumentLayout } from '../engine/layout'
import type { DocumentSettings } from '../engine/settings'
import { exportPdf, exportPng, type ExportFormat, type ExportQuality } from '../export/exportDocument'
import { useI18n } from '../i18n/context'
import { Icon } from './Icon'
import { Segmented } from './ui'

interface Props {
  open: boolean
  onClose: () => void
  layout: DocumentLayout | null
  settings: DocumentSettings
}

export function ExportDialog({ open, onClose, layout, settings }: Props) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [format, setFormat] = useState<ExportFormat>('pdf')
  const [quality, setQuality] = useState<ExportQuality>('high')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const run = async () => {
    if (!layout) return
    setBusy(true)
    try {
      await (format === 'pdf' ? exportPdf : exportPng)(layout, settings, quality)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  const options: Array<{ value: ExportFormat; title: string; hint: string }> = [
    { value: 'pdf', title: t('exportPdf'), hint: t('exportPdfHint') },
    { value: 'png', title: t('exportPng'), hint: t('exportPngHint') },
  ]

  return (
    <dialog ref={ref} className="export-dialog" onClose={onClose} onCancel={onClose}>
      <h2>{t('exportTitle')}</h2>
      <div className="format-options" role="radiogroup">
        {options.map((o) => (
          <label key={o.value} className={`format-option ${format === o.value ? 'active' : ''}`}>
            <input
              type="radio"
              name="format"
              value={o.value}
              checked={format === o.value}
              onChange={() => setFormat(o.value)}
            />
            <span className="format-title">{o.title}</span>
            <span className="format-hint">{o.hint}</span>
          </label>
        ))}
      </div>
      <div className="field">
        <span className="label">{t('exportQuality')}</span>
        <Segmented<ExportQuality>
          label={t('exportQuality')}
          value={quality}
          options={[
            { value: 'standard', label: t('qualityStandard') },
            { value: 'high', label: t('qualityHigh') },
          ]}
          onChange={setQuality}
        />
      </div>
      <div className="dialog-actions">
        <button type="button" className="btn ghost" onClick={onClose}>
          {t('cancel')}
        </button>
        <button type="button" className="btn primary" onClick={run} disabled={busy || !layout}>
          <Icon as={Download} />
          {busy ? t('exporting') : t('download')}
        </button>
      </div>
    </dialog>
  )
}
