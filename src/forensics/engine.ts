import type { Analyze, AutopsyReport, ForensicFinding, OrganAnalyzer, OrganId, OrganReport } from './types';
import { analyzeBrain } from './brain';
import { analyzeSkeleton } from './skeleton';
import { analyzeCirculatory } from './circulatory';
import { analyzeNervous } from './nervous';
import {
  ORGAN_ORDER,
  bpmFor,
  buildOrganReport,
  caseNumberFor,
  computeVitality,
  makeFinding,
  sortFindings,
  triageFor,
} from './scoring';

export const MAX_INPUT_CHARS = 2 * 1024 * 1024;

const ANALYZERS: Record<OrganId, OrganAnalyzer> = {
  brain: analyzeBrain,
  skeleton: analyzeSkeleton,
  circulatory: analyzeCirculatory,
  nervous: analyzeNervous,
};

function errorReport(organ: OrganId, err: unknown): OrganReport {
  const detail = err instanceof Error ? err.message : String(err);
  return buildOrganReport(organ, [
    makeFinding(
      organ,
      'analyzer-error',
      'critical',
      `Analyzer failed: ${detail.slice(0, 120)}`,
      undefined,
      'Report this input as a bug; the page could not be examined for this organ.',
    ),
  ]);
}

function causeOfDeath(findings: ForensicFinding[], stable: boolean): string {
  const top = findings[0];
  if (stable || !top) return 'No terminal condition found.';
  const organ = top.organ.charAt(0).toUpperCase() + top.organ.slice(1);
  return `${organ} failure: ${top.message}`;
}

export const analyze: Analyze = (html, parser) => {
  const input = (typeof html === 'string' ? html : String(html ?? '')).slice(0, MAX_INPUT_CHARS);

  let doc: Document | null = null;
  let parseError: unknown;
  try {
    doc = parser.parse(input);
  } catch (e) {
    parseError = e;
  }

  const organs = {} as Record<OrganId, OrganReport>;
  for (const organ of ORGAN_ORDER) {
    try {
      if (!doc) throw parseError ?? new Error('parse failed');
      organs[organ] = ANALYZERS[organ](doc, input);
    } catch (e) {
      organs[organ] = errorReport(organ, e);
    }
  }

  const vitality = computeVitality(organs);
  const triage = triageFor(vitality);
  const findings = sortFindings(ORGAN_ORDER.flatMap((o) => organs[o].findings));

  const report: AutopsyReport = {
    caseNumber: caseNumberFor(input),
    organs,
    vitality,
    triage,
    bpm: bpmFor(vitality),
    causeOfDeath: causeOfDeath(findings, triage === 'STABLE'),
    findings,
  };
  return report;
};
