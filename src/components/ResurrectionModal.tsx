import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Download, X } from 'lucide-react'
import type { AutopsyReport } from '../forensics/types.ts'
import { buildDeathCertificate, buildResurrectSpec } from '../forensics/resurrectionSpec.ts'
import { downloadText } from '../lib/download.ts'

interface Props {
  report: AutopsyReport
  onClose: () => void
}

const FOCUSABLE = 'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])'

/** Rendered only while open. Restores focus to the trigger on unmount. */
export default function ResurrectionModal({ report, onClose }: Props) {
  const [tab, setTab] = useState<'spec' | 'certificate'>('spec')
  const dialogRef = useRef<HTMLDivElement>(null)
  const files = useMemo(
    () => ({
      spec: { name: 'DOMortem-resurrect.spec.md', text: buildResurrectSpec(report) },
      certificate: { name: 'DOMortem-certificate.md', text: buildDeathCertificate(report) },
    }),
    [report],
  )

  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null
    dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => trigger?.focus()
  }, [])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab') return
    const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
      (el) => !el.hasAttribute('disabled'),
    )
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (active === last || !dialogRef.current?.contains(active))) {
      e.preventDefault()
      first.focus()
    }
  }

  const downloadBoth = () => {
    downloadText(files.certificate.name, files.certificate.text)
    downloadText(files.spec.name, files.spec.text)
  }

  const current = files[tab]
  const tabClass = (on: boolean) =>
    `rounded-t border border-b-0 px-3 py-1.5 text-xs font-medium ${
      on ? 'border-hairline bg-obsidian text-bone' : 'border-transparent text-ash hover:text-bone'
    }`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="resurrection-title"
        onKeyDown={onKeyDown}
        className="flex max-h-full w-full max-w-3xl flex-col rounded border border-hairline bg-steel"
      >
        <div className="flex items-center justify-between border-b border-hairline p-3">
          <h2 id="resurrection-title" className="text-sm font-semibold text-bone">
            Resurrection files <span className="font-mono text-ash">{report.caseNumber}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-ash hover:text-bone">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-3 pt-2">
          <div role="tablist" aria-label="File previews" className="flex gap-1">
            <button type="button" role="tab" id="tab-spec" aria-selected={tab === 'spec'} aria-controls="preview-panel" onClick={() => setTab('spec')} className={tabClass(tab === 'spec')}>
              DOMortem-resurrect.spec.md
            </button>
            <button type="button" role="tab" id="tab-cert" aria-selected={tab === 'certificate'} aria-controls="preview-panel" onClick={() => setTab('certificate')} className={tabClass(tab === 'certificate')}>
              DOMortem-certificate.md
            </button>
          </div>
          <div id="preview-panel" role="tabpanel" aria-labelledby={tab === 'spec' ? 'tab-spec' : 'tab-cert'} className="min-h-0 flex-1 overflow-auto rounded-b rounded-tr border border-hairline bg-obsidian">
            <pre tabIndex={0} aria-label={`Preview of ${current.name}`} className="whitespace-pre-wrap p-3 font-mono text-xs text-bone">
              {current.text}
            </pre>
          </div>
        </div>
        <div className="flex justify-end gap-2 p-3">
          <button type="button" onClick={onClose} className="rounded border border-hairline px-3 py-1.5 text-xs font-medium text-bone hover:border-phosphor">
            Close
          </button>
          <button type="button" onClick={downloadBoth} className="inline-flex items-center gap-1.5 rounded border border-phosphor bg-phosphor/15 px-3 py-1.5 text-xs font-semibold text-bone">
            <Download size={14} aria-hidden="true" />
            Download both
          </button>
        </div>
      </div>
    </div>
  )
}
