// Shared contract between forensics, audio, data and components.
// Pure types only. No React, no browser globals.

export type OrganId = 'brain' | 'skeleton' | 'circulatory' | 'nervous';
export type Severity = 'fatal' | 'critical' | 'warning' | 'healthy';
export type Triage = 'DOA' | 'CRITICAL' | 'UNSTABLE' | 'STABLE';

export interface ForensicFinding {
  /** Stable rule id, e.g. "brain.missing-title". */
  id: string;
  organ: OrganId;
  severity: Severity;
  message: string;
  /** DOM snippet, whitespace-collapsed, max 200 chars. */
  evidence?: string;
  /** Exact remediation step. */
  fix?: string;
}

export interface OrganReport {
  organ: OrganId;
  /** Integer, 0-100. */
  score: number;
  severity: Severity;
  findings: ForensicFinding[];
}

export interface AutopsyReport {
  /** "CRN-" + 6 hex chars, deterministic hash of the input. */
  caseNumber: string;
  organs: Record<OrganId, OrganReport>;
  /** Integer, 0-100. */
  vitality: number;
  triage: Triage;
  /** Integer. DOA 0, CRITICAL 120-160, UNSTABLE 90-110, STABLE 60-75. */
  bpm: number;
  causeOfDeath: string;
  /** All findings, sorted worst severity first. */
  findings: ForensicFinding[];
}

/** Injected so forensics never touches browser globals. */
export interface HtmlParser {
  parse(html: string): Document;
}

/** Signature every organ module exports as `analyze<Organ>`. */
export type OrganAnalyzer = (doc: Document, rawHtml: string) => OrganReport;

/** Engine entry point. Never throws. */
export type Analyze = (html: string, parser: HtmlParser) => AutopsyReport;

/** Preset Corpse shape exported from src/data/corpses.ts as `CORPSES`. */
export interface Corpse {
  id: 'legacy-ecommerce' | 'broken-saas' | 'healthy-baseline';
  label: string;
  tagline: string;
  html: string;
}

export const SEVERITY_PENALTY: Record<Severity, number> = {
  fatal: 40,
  critical: 20,
  warning: 8,
  healthy: 0,
};
