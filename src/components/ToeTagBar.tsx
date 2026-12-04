import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ClipboardPaste, FileDown, Loader2, Volume2, VolumeX, X } from 'lucide-react'
import { CORPSES } from '../data/corpses.ts'
import type { AutopsyReport } from '../forensics/types.ts'
import { TRIAGE_STYLE } from './severityStyle.ts'

interface Props {
  report: AutopsyReport | null
  booting: boolean
  /** Called with raw HTML. The caller runs the autopsy. */
  onSubmitHtml: (html: string) => void
  onExport: () => void
  audio: { supported: boolean; active: boolean; toggle: () => void }
}

const MESSAGES: Record<string, string> = {
  METHOD_NOT_ALLOWED: 'The exhume service only accepts POST requests.',
  INVALID_BODY: 'The request was malformed. Reload the page and try again.',
  INVALID_URL: 'That is not a valid http(s) URL.',
  BLOCKED_HOST: 'That host is blocked (private or local addresses are not allowed).',
  TIMEOUT: 'The site took longer than 5 seconds to answer.',
  TOO_LARGE: 'The page is larger than 1.5 MB.',
  UPSTREAM_ERROR: 'The site could not be reached or did not return a page.',
}

const PILLS = ['DOA Store', 'Critical SaaS', 'Resurrected']
const FOCUSABLE = 'button, textarea, input, [tabindex]:not([tabindex="-1"])'
const btn =
  'inline-flex h-8 items-center gap-1.5 rounded-sm border border-hairline bg-steel px-3 font-mono text-[11px] font-medium uppercase tracking-wider text-bone hover:border-faint'

/** Case display: DM-2026-<hex>, derived from the engine's caseNumber. */
export function caseLabel(caseNumber: string): string {
  return `CASE #DM-2026-${caseNumber.replace(/^CRN-/i, '').toUpperCase()}`
}

export default function ToeTagBar({ report, booting, onSubmitHtml, onExport, audio }: Props) {
  const [pasteOpen, setPasteOpen] = useState(false)
  const [paste, setPaste] = useState('')
  const [url, setUrl] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState<number | null>(0)
  const urlId = useId()
  const pasteId = useId()
  const errorId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const submitRef = useRef(onSubmitHtml)
  useEffect(() => {
    submitRef.current = onSubmitHtml
  })

  const loadPreset = (i: number) => {
    setError(null)
    setActive(i)
    submitRef.current(CORPSES[i].html)
  }

  // Keys 1-3 load presets, unless the user is typing.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest('input, textarea, [role="dialog"]')) return
      const i = Number(e.key) - 1
      if (Number.isInteger(i) && i >= 0 && i < CORPSES.length) loadPreset(i)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!pasteOpen) return
    const trigger = document.activeElement as HTMLElement | null
    dialogRef.current?.querySelector<HTMLElement>('textarea')?.focus()
    return () => trigger?.focus()
  }, [pasteOpen])

  const onDialogKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setPasteOpen(false)
    if (e.key !== 'Tab') return
    const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const submitPaste = (e: FormEvent) => {
    e.preventDefault()
    if (paste.trim() === '') {
      setError('Paste some HTML first.')
      return
    }
    setError(null)
    setActive(null)
    setPasteOpen(false)
    onSubmitHtml(paste)
  }

  const submitUrl = async (e: FormEvent) => {
    e.preventDefault()
    if (url.trim() === '') {
      setError('Enter a URL to exhume.')
      return
    }
    setError(null)
    setPending(true)
    try {
      const res = await fetch('/api/exhume', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      })
      const d = (await res.json()) as { html?: string; error?: { code?: string; message?: string } }
      if (res.ok && typeof d.html === 'string') {
        setActive(null)
        onSubmitHtml(d.html)
      } else {
        const code = d.error?.code
        setError((code && MESSAGES[code]) || d.error?.message || 'Exhumation failed. The previous report is kept.')
      }
    } catch {
      setError('Could not reach the exhume service. The previous report is kept.')
    } finally {
      setPending(false)
    }
  }

  const tone = report && !booting ? TRIAGE_STYLE[report.triage] : null
  const status = booting ? 'DISSECTING DOM...' : tone ? tone.status : 'AUTOPSY READY'

  return (
    <header
      aria-label="Toe tag bar"
      className="relative grid gap-x-4 gap-y-2 border-b border-hairline bg-steel px-4 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center"
    >
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="flex items-center gap-2">
          <span className="rounded-sm border border-faint px-1.5 py-0.5 font-mono text-xs font-bold tracking-[0.2em] text-bone">DOMortem</span>
          <span className="sr-only">Post-Mortem Forensics for Dying Websites</span>
        </h1>
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-wider" role="status">
          <span aria-hidden="true" className={`led h-2 w-2 rounded-full ${tone ? tone.led : 'bg-meta'}`} />
          <span className={tone ? tone.text : 'text-ash'}>{status}</span>
        </p>
        <p className="hidden truncate font-mono text-[11px] text-meta xl:block">
          {report && !booting ? caseLabel(report.caseNumber) : 'CASE #DM-2026-------'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={submitUrl} className="relative flex items-center gap-2" noValidate>
          <label htmlFor={urlId} className="sr-only">
            Page URL to exhume
          </label>
          <input
            id={urlId}
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            aria-describedby={error ? errorId : undefined}
            className="h-8 w-48 rounded-sm border border-hairline bg-obsidian px-2 font-mono text-xs text-bone placeholder:text-meta xl:w-60"
          />
          <button type="submit" disabled={pending} className={`${btn} disabled:opacity-60`}>
            {pending && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
            {pending ? 'Exhuming...' : 'Exhume'}
          </button>
          <p
            id={errorId}
            role="alert"
            className={`absolute left-0 top-full z-20 mt-1 max-w-xs rounded-sm border border-crimson bg-obsidian px-2 py-1 text-xs text-crimson-hi ${error ? '' : 'hidden'}`}
          >
            {error}
          </p>
        </form>
        <div role="group" aria-label="Preset corpses" className="flex">
          {CORPSES.map((c, i) => (
            <button
              key={c.id}
              type="button"
              title={`${c.label}. ${c.tagline}`}
              aria-pressed={active === i}
              onClick={() => loadPreset(i)}
              className={`h-8 border border-hairline px-2.5 font-mono text-[11px] uppercase tracking-wider first:rounded-l-sm last:rounded-r-sm [&:not(:first-child)]:-ml-px ${
                active === i ? 'relative z-10 border-bone bg-hairline text-bone' : 'bg-steel text-ash hover:text-bone'
              }`}
            >
              [{i + 1}] {PILLS[i] ?? c.label}
            </button>
          ))}
        </div>
        <button type="button" aria-haspopup="dialog" onClick={() => setPasteOpen(true)} className={btn}>
          <ClipboardPaste size={13} aria-hidden="true" />
          Paste HTML
        </button>
      </div>

      <div className="flex items-center gap-2 lg:justify-end">
        {audio.supported ? (
          <button
            type="button"
            aria-pressed={audio.active}
            onClick={audio.toggle}
            className={`${btn} ${audio.active ? 'border-phosphor text-phosphor' : ''}`}
          >
            {audio.active ? <Volume2 size={13} aria-hidden="true" /> : <VolumeX size={13} aria-hidden="true" />}
            Audio vitals
            <span aria-hidden="true" className="flex h-3 items-end gap-0.5">
              {[0, 1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`w-0.5 rounded-full ${audio.active ? 'vital-bar h-3 bg-phosphor' : 'h-0.5 bg-faint'}`}
                  style={{ animationDelay: `${n * 120}ms` }}
                />
              ))}
            </span>
            <span className="sr-only">{audio.active ? 'on' : 'off'}</span>
          </button>
        ) : (
          <p className="font-mono text-[11px] text-meta">Audio unavailable</p>
        )}
        <button
          type="button"
          disabled={!report || booting}
          onClick={onExport}
          className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-phosphor bg-phosphor px-3 font-mono text-[11px] font-bold uppercase tracking-wider text-obsidian hover:bg-bone hover:border-bone disabled:opacity-40"
        >
          <FileDown size={13} aria-hidden="true" />
          Export Kiro Spec
        </button>
      </div>

      {pasteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 p-4">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${pasteId}-t`}
            onKeyDown={onDialogKey}
            className="w-full max-w-2xl rounded-sm border border-hairline bg-steel p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id={`${pasteId}-t`} className="font-mono text-xs uppercase tracking-wider text-ash">
                Paste HTML specimen
              </h2>
              <button type="button" aria-label="Close paste dialog" onClick={() => setPasteOpen(false)} className="text-ash hover:text-bone">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={submitPaste} noValidate className="space-y-3">
              <label htmlFor={pasteId} className="sr-only">
                HTML to examine
              </label>
              <textarea
                id={pasteId}
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder="<!doctype html>..."
                aria-describedby={error ? errorId : undefined}
                className="h-56 w-full resize-none rounded-sm border border-hairline bg-obsidian p-2 font-mono text-xs text-bone placeholder:text-meta"
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-crimson-hi" role="alert">
                  {error}
                </p>
                <button type="submit" className={btn}>
                  Analyze
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  )
}
