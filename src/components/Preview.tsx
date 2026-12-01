import type { DocumentLayout } from '../engine/layout'
import type { DocumentSettings } from '../engine/settings'
import { useI18n } from '../i18n/context'
import { PageCanvas } from './PageCanvas'

export function Preview({ layout, settings }: { layout: DocumentLayout | null; settings: DocumentSettings }) {
  const { t } = useI18n()
  if (!layout) return <div className="preview-loading">{t('loadingFonts')}</div>
  const total = Math.max(1, layout.pages.length)
  return (
    <div className="pages">
      {Array.from({ length: total }, (_, i) => (
        <figure key={i} className="page-frame">
          <PageCanvas doc={layout} index={i} settings={settings} label={t('pageOf', { n: i + 1, total })} />
          {total > 1 && <figcaption>{t('pageOf', { n: i + 1, total })}</figcaption>}
        </figure>
      ))}
    </div>
  )
}
