# DOMortem Architecture

DOMortem is a forensic digital autopsy workbench. It audits HTML/DOM health, shows vitals on a live ECG monitor, and outputs a Kiro Resurrection Spec.

## Layers (strictly isolated)

| Layer | Path | Rule |
|---|---|---|
| Forensics | `src/forensics/` | Pure TypeScript diagnostic engine. No React imports. No browser-only globals (`window`, `document`, `AudioContext`). Must run in Vitest/Node via an injected parser (DOMParser from jsdom, or a lightweight HTML parser). |
| Audio | `src/audio/` | Pure Web Audio API procedural ECG synth: heartbeat pulse, arrhythmia blip, flatline tone. Master gain clamped to `<= 0.4`. Clean `start()` / `stop()` lifecycle (disconnect nodes, close context). No external audio files. |
| Data | `src/data/` | Three self-contained HTML "Preset Corpses": a bloated legacy e-commerce page, a broken SaaS landing page, a healthy baseline site. No network requests. |
| Components | `src/components/` | React + Tailwind UI. Reads typed `AutopsyReport` objects only. No analysis logic in components. |

## Dependency direction

`components` -> `forensics`, `audio`, `data`. 
`forensics`, `audio`, `data` never import from `components`.
`forensics` never imports from `audio`. `audio` never imports from `forensics` (components pass it plain numbers, such as BPM and vitality).

## Types: `src/forensics/types.ts`

```ts
export type OrganId = 'brain' | 'skeleton' | 'circulatory' | 'nervous';
export type Severity = 'fatal' | 'critical' | 'warning' | 'healthy';

export interface ForensicFinding {
  id: string;            // stable rule id, e.g. "brain.missing-title"
  organ: OrganId;
  severity: Severity;
  message: string;
  evidence?: string;     // DOM snippet
  fix?: string;          // remediation hint for the Resurrection Spec
}

export interface OrganReport {
  organ: OrganId;
  score: number;         // integer, 0-100
  severity: Severity;
  findings: ForensicFinding[];
}

export interface AutopsyReport {
  caseNumber: string;    // deterministic from input, never random or time-based
  organs: Record<OrganId, OrganReport>;
  vitality: number;      // integer, 0-100
  findings: ForensicFinding[];
}
```

## Organ mapping

- `brain`: `<head>` and metadata (title, description, lang, viewport).
- `skeleton`: document structure and semantic landmarks (`<main>`, headings, nesting).
- `circulatory`: resources and weight (scripts, styles, images, blocking assets).
- `nervous`: interactivity and accessibility (links, buttons, forms, labels, alt text).

## Rules

- Forensics functions are pure: same input gives the same output. No `Date.now()`, no `Math.random()`.
- Every score is clamped to an integer in `[0, 100]` at a single choke point.
- Analyzers never throw. Malformed input yields a valid report.
- The Resurrection Spec is generated from `AutopsyReport` only.
