import type { AutopsyReport, OrganId, Severity } from '../forensics/types.ts'
import { ecgSample } from './EcgMonitor.tsx'
import { SEVERITY_STYLE } from './severityStyle.ts'

interface Props {
  report: AutopsyReport
  selected: OrganId | null
  onSelect: (organ: OrganId | null) => void
}

const ORGANS: { id: OrganId; name: string; sub: string }[] = [
  { id: 'brain', name: 'BRAIN', sub: 'SEO & AI' },
  { id: 'skeleton', name: 'SKELETON', sub: 'A11Y & DOM' },
  { id: 'circulatory', name: 'CIRCULATORY', sub: 'BLOAT & PERF' },
  { id: 'nervous', name: 'NERVOUS', sub: 'UX FRICTION' },
]

const STROKE: Record<Severity, string> = {
  fatal: 'var(--color-crimson)',
  critical: 'var(--color-crimson)',
  warning: 'var(--color-amber)',
  healthy: 'var(--color-phosphor)',
}

/** Two heartbeats of ECG whose amplitude is the organ score. Flat at 0. */
function Spark({ score, severity }: { score: number; severity: Severity }) {
  const pts: string[] = []
  for (let x = 0; x <= 80; x += 2) {
    const y = 12 - (score === 0 ? 0 : ecgSample(x / 40 + 0.05, 60, 'STABLE', score)) * 10
    pts.push(`${x},${y.toFixed(1)}`)
  }
  return (
    <svg viewBox="0 0 80 24" className="h-6 w-full" aria-hidden="true" preserveAspectRatio="none">
      <polyline points={pts.join(' ')} fill="none" stroke={STROKE[severity]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function OrganMatrix({ report, selected, onSelect }: Props) {
  return (
    <section aria-label="Organ triage matrix">
      <h2 className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-meta">Organ triage matrix</h2>
      <div className="grid grid-cols-2 gap-2">
        {ORGANS.map((o) => {
          const r = report.organs[o.id]
          const st = SEVERITY_STYLE[r.severity]
          const on = selected === o.id
          const defects = r.findings.filter((f) => f.severity !== 'healthy').length
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              aria-label={`${o.name}, ${o.sub}, score ${r.score}, ${st.label}, ${defects} defects`}
              onClick={() => onSelect(on ? null : o.id)}
              className={`rounded-sm border bg-steel p-2.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] ${
                on ? `${st.border} bg-hairline/40` : 'border-hairline hover:border-faint'
              }`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-[11px] font-bold tracking-wider text-bone">{o.name}</span>
                <span className={`font-mono text-xl font-bold leading-none ${st.text}`}>{r.score}</span>
              </span>
              <span className="block font-mono text-[10px] tracking-wider text-meta">{o.sub}</span>
              <Spark score={r.score} severity={r.severity} />
              <span className="flex items-center justify-between font-mono text-[10px] text-meta">
                <span>{defects} DEFECTS</span>
                <span className={`inline-flex items-center gap-1 ${st.text}`}>
                  <st.Icon size={10} aria-hidden="true" />
                  {st.label.toUpperCase()}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
