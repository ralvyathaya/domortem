import { OctagonAlert, ShieldCheck, Skull, TriangleAlert } from 'lucide-react'
import type { Severity, Triage } from '../forensics/types.ts'

// Static class strings so Tailwind can see them. Colors come from @theme tokens.
// Accent colors carry diagnostic meaning only. Text uses crimson-hi to pass AA on steel.
export const SEVERITY_STYLE = {
  fatal: { label: 'Fatal', text: 'text-crimson-hi', border: 'border-crimson', bg: 'bg-crimson/10', Icon: Skull },
  critical: { label: 'Critical', text: 'text-crimson-hi', border: 'border-crimson', bg: 'bg-crimson/5', Icon: OctagonAlert },
  warning: { label: 'Warning', text: 'text-amber', border: 'border-amber', bg: 'bg-amber/5', Icon: TriangleAlert },
  healthy: { label: 'Healthy', text: 'text-phosphor', border: 'border-phosphor', bg: 'bg-phosphor/5', Icon: ShieldCheck },
} as const satisfies Record<Severity, unknown>

export const SEVERITY_ORDER: Severity[] = ['fatal', 'critical', 'warning', 'healthy']

export const TRIAGE_STYLE: Record<
  Triage,
  { text: string; border: string; severity: Severity; token: string; led: string; status: string }
> = {
  DOA: { text: 'text-crimson-hi', border: 'border-crimson', severity: 'fatal', token: '--color-crimson', led: 'bg-crimson', status: 'FLATLINE DETECTED' },
  CRITICAL: { text: 'text-crimson-hi', border: 'border-crimson', severity: 'critical', token: '--color-crimson', led: 'bg-crimson', status: 'CRITICAL ARRHYTHMIA' },
  UNSTABLE: { text: 'text-amber', border: 'border-amber', severity: 'warning', token: '--color-amber', led: 'bg-amber', status: 'VITALS UNSTABLE' },
  STABLE: { text: 'text-phosphor', border: 'border-phosphor', severity: 'healthy', token: '--color-phosphor', led: 'bg-phosphor', status: 'VITALS STABLE' },
}
