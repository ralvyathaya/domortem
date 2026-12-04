import { useState, type ReactNode } from 'react'
import { ChevronRight, X } from 'lucide-react'
import type { AutopsyReport, ForensicFinding, OrganId, Severity } from '../forensics/types.ts'
import { SEVERITY_ORDER, SEVERITY_STYLE, TRIAGE_STYLE } from './severityStyle.ts'

interface Props {
  report: AutopsyReport
  organ: OrganId | null
  severity: Severity | null
  onOrgan: (o: OrganId | null) => void
  onSeverity: (s: Severity | null) => void
}

const rank = (s: Severity) => SEVERITY_ORDER.indexOf(s)
const FILTERS: (Severity | null)[] = [null, 'fatal', 'critical', 'warning']
const OPEN_BY_DEFAULT = 4

/** Minimal HTML syntax coloring: tags, attribute names, quoted values. */
const TOKEN = /(<\/?[\w-]+|\/?>)|([\w:-]+)(?==)|("[^"]*"|'[^']*')/g
export function highlight(src: string): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const m of src.matchAll(TOKEN)) {
    const i = m.index ?? 0
    if (i > at) out.push(src.slice(at, i))
    const cls = m[1] ? 'text-bone font-semibold' : m[2] ? 'text-ash' : 'text-ice'
    out.push(
      <span key={i} className={cls}>
        {m[0]}
      </span>,
    )
    at = i + m[0].length
  }
  if (at < src.length) out.push(src.slice(at))
  return out
}

const pill = (active: boolean) =>
  `h-7 rounded-sm border px-2.5 font-mono text-[11px] uppercase tracking-wider ${
    active ? 'border-bone bg-hairline text-bone' : 'border-hairline text-ash hover:text-bone'
  }`

export default function FindingsDossier({ report, organ, severity, onOrgan, onSeverity }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const tone = TRIAGE_STYLE[report.triage]
  const shown: { f: ForensicFinding; key: string }[] = report.findings
    .map((f, i) => ({ f, key: `${f.id}#${i}` }))
    .filter(({ f }) => (organ ? f.organ === organ : true) && (severity ? f.severity === severity : true))
    .sort((a, b) => rank(a.f.severity) - rank(b.f.severity))

  return (
    <section aria-label="Findings dossier" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className={`rounded-sm border border-l-4 bg-steel p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] ${tone.border}`}>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-meta">Cause of death</p>
        <p className="mt-1 text-base font-medium leading-snug text-bone">{report.causeOfDeath}</p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col rounded-sm border border-hairline bg-steel shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <div className="flex flex-wrap items-center gap-2 border-b border-hairline p-3">
          <div role="group" aria-label="Filter by severity" className="flex gap-1.5">
            {FILTERS.map((s) => (
              <button key={s ?? 'all'} type="button" aria-pressed={severity === s} onClick={() => onSeverity(s)} className={pill(severity === s)}>
                {s ?? 'All'}
              </button>
            ))}
          </div>
          {organ && (
            <button
              type="button"
              onClick={() => onOrgan(null)}
              aria-label={`Clear organ filter: ${organ}`}
              className="inline-flex h-7 items-center gap-1 rounded-sm border border-bone px-2 font-mono text-[11px] uppercase tracking-wider text-bone"
            >
              Organ: {organ}
              <X size={11} aria-hidden="true" />
            </button>
          )}
          <p className="ml-auto font-mono text-[11px] text-meta" aria-live="polite">
            {shown.length} / {report.findings.length} FINDINGS
          </p>
        </div>

        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3" aria-label="Findings list">
          {shown.length === 0 && <li className="text-sm text-ash">No findings match these filters.</li>}
          {shown.map(({ f, key }, idx) => {
            const st = SEVERITY_STYLE[f.severity]
            const isOpen = open[key] ?? idx < OPEN_BY_DEFAULT
            return (
              <li key={key} className={`rounded-sm border border-hairline border-l-2 ${st.border} ${st.bg}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen((o) => ({ ...o, [key]: !isOpen }))}
                  className="flex w-full items-start gap-2 p-3 text-left"
                >
                  <ChevronRight size={14} aria-hidden="true" className={`mt-0.5 shrink-0 text-meta transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-px font-mono text-[10px] font-bold uppercase tracking-wider ${st.border} ${st.text}`}>
                        <st.Icon size={10} aria-hidden="true" />
                        {st.label}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-meta">{f.organ}</span>
                      <span className="font-mono text-[10px] text-meta">{f.id}</span>
                    </span>
                    <span className="mt-1 block text-sm text-bone">{f.message}</span>
                  </span>
                </button>
                {isOpen && (
                  <div className="space-y-2 px-3 pb-3 pl-8">
                    {f.evidence && (
                      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-sm border border-hairline bg-obsidian p-2 font-mono text-xs text-ash">
                        {highlight(f.evidence)}
                      </pre>
                    )}
                    {f.fix && (
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-phosphor">Remediation protocol</p>
                        <p className="mt-0.5 font-mono text-xs text-bone">{f.fix}</p>
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
