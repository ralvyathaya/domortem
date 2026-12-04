import type { ForensicFinding, OrganId, OrganReport, Severity, Triage } from './types';
import { SEVERITY_PENALTY } from './types';

/** Per-element rules emit at most this many findings. */
export const MAX_PER_RULE = 5;

export const ORGAN_ORDER: readonly OrganId[] = ['brain', 'skeleton', 'circulatory', 'nervous'];

const SEVERITY_RANK: Record<Severity, number> = { fatal: 0, critical: 1, warning: 2, healthy: 3 };

/** The single choke point: every score passes through here. */
export function clampInt(n: number, min = 0, max = 100): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function makeFinding(
  organ: OrganId,
  rule: string,
  severity: Severity,
  message: string,
  evidence?: string,
  fix?: string,
): ForensicFinding {
  const f: ForensicFinding = { id: `${organ}.${rule}`, organ, severity, message };
  if (evidence) f.evidence = evidence;
  if (fix) f.fix = fix;
  return f;
}

export function organSeverity(score: number): Severity {
  if (score < 40) return 'fatal';
  if (score < 65) return 'critical';
  if (score < 85) return 'warning';
  return 'healthy';
}

export function triageFor(vitality: number): Triage {
  if (vitality < 40) return 'DOA';
  if (vitality < 65) return 'CRITICAL';
  if (vitality < 85) return 'UNSTABLE';
  return 'STABLE';
}

function lerp(v: number, v0: number, v1: number, b0: number, b1: number): number {
  return Math.round(b0 + ((v - v0) / (v1 - v0)) * (b1 - b0));
}

/** Lower vitality gives a higher BPM inside each band. */
export function bpmFor(vitality: number): number {
  const v = clampInt(vitality);
  switch (triageFor(v)) {
    case 'DOA':
      return 0;
    case 'CRITICAL':
      return lerp(v, 40, 64, 160, 120);
    case 'UNSTABLE':
      return lerp(v, 65, 84, 110, 90);
    default:
      return lerp(v, 85, 100, 75, 60);
  }
}

/** "CRN-" + 6 hex chars of the 32-bit FNV-1a hash of the input. */
export function caseNumberFor(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return 'CRN-' + (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

export function buildOrganReport(organ: OrganId, findings: ForensicFinding[]): OrganReport {
  const penalty = findings.reduce((s, f) => s + SEVERITY_PENALTY[f.severity], 0);
  const score = clampInt(100 - penalty);
  return { organ, score, severity: organSeverity(score), findings };
}

export function computeVitality(organs: Record<OrganId, OrganReport>): number {
  const sum = ORGAN_ORDER.reduce((s, o) => s + organs[o].score, 0);
  return clampInt(sum / ORGAN_ORDER.length);
}

export function severityRank(s: Severity): number {
  return SEVERITY_RANK[s];
}

/** Worst severity first, then rule id, then original order. Stable. */
export function sortFindings(findings: ForensicFinding[]): ForensicFinding[] {
  return findings
    .map((f, i) => ({ f, i }))
    .sort((a, b) => {
      const s = SEVERITY_RANK[a.f.severity] - SEVERITY_RANK[b.f.severity];
      if (s) return s;
      if (a.f.id !== b.f.id) return a.f.id < b.f.id ? -1 : 1;
      return a.i - b.i;
    })
    .map((x) => x.f);
}
