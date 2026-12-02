import { FileUp } from 'lucide-react'
import { useState, type DragEvent } from 'react'
import { IMPORT_ACCEPT, ImportError, readTextFromFile, type ImportProblem } from '../import/importFile'
import { useI18n } from '../i18n/context'
import type { Dictionary } from '../i18n/en'
import { Icon } from './Icon'

const PROBLEM_MESSAGE: Record<ImportProblem, keyof Dictionary> = {
  unsupported: 'importUnsupported',
  legacyDoc: 'importLegacyDoc',
  tooLarge: 'importTooLarge',
  unreadable: 'importUnreadable',
  empty: 'importEmpty',
  scannedPdf: 'importScannedPdf',
  lockedPdf: 'importLockedPdf',
}

interface Props {
  text: string
  /** Whether the current text is the user's own (vs. the sample), so replacing it needs a confirm. */
  edited: boolean
  onChange: (text: string) => void
}

/** The text box, plus opening Word / text files by button or drag-and-drop. */
export function TextInput({ text, edited, onChange }: Props) {
  const { t } = useI18n()
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [dragging, setDragging] = useState(false)

  const open = async (file: File | undefined) => {
    if (!file) return
    try {
      const content = await readTextFromFile(file)
      if (edited && text.trim() && !window.confirm(t('importReplace', { file: file.name }))) return
      onChange(content)
      setMessage({ kind: 'ok', text: t('importDone', { file: file.name }) })
    } catch (err) {
      const problem = err instanceof ImportError ? err.problem : 'unreadable'
      setMessage({ kind: 'error', text: t(PROBLEM_MESSAGE[problem], { file: file.name }) })
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void open(e.dataTransfer.files[0])
  }

  return (
    <div className="text-input">
      <div className="text-input-header">
        <label className="text-label" htmlFor="text">
          {t('textLabel')}
        </label>
        <label className="btn ghost small">
          <Icon as={FileUp} />
          {t('openFile')}
          <input
            type="file"
            accept={IMPORT_ACCEPT}
            hidden
            onChange={(e) => {
              void open(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <div
        className={`textarea-wrap ${dragging ? 'dragging' : ''}`}
        data-drop-hint={t('dropHere')}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDragging(true)
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <textarea
          id="text"
          dir="auto"
          value={text}
          placeholder={t('textPlaceholder')}
          onChange={(e) => {
            setMessage(null)
            onChange(e.target.value)
          }}
          rows={9}
        />
      </div>
      {message && (
        <p className={message.kind === 'ok' ? 'import-ok' : 'error-text'} role="status">
          {message.text}
        </p>
      )}
    </div>
  )
}
