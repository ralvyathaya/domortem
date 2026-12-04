# DOMortem MVP: Design

## Overview

```
Toe Tag (preset | paste | URL) -> HTML string
   URL -> /api/exhume (serverless) -> HTML string
HTML -> forensics.analyze(html, parser) -> AutopsyReport
AutopsyReport -> components (Organ matrix, 3D hologram, ECG, Dossier, Resurrection modal)
AutopsyReport -> audio (bpm, triage) via useAudioVitals
AutopsyReport -> export/ (markdown builders)
```

Layers follow `architecture.md`. Forensics never touches the browser.

## File layout

```
api/exhume.ts                 serverless fetch proxy
src/forensics/
  types.ts  engine.ts  scoring.ts  snippet.ts
  brain.ts  skeleton.ts  circulatory.ts  nervous.ts
  resurrectionSpec.ts         export builders (pure)
  __tests__/                  PBT suites
src/audio/ecgSynth.ts
src/data/corpses.ts           3 HTML strings + metadata
src/components/
  ToeTagBar.tsx  EcgMonitor.tsx  OrganMatrix.tsx  DomHologram3D.tsx
  FindingsDossier.tsx  ResurrectionModal.tsx  severityStyle.ts
src/lib/
  browserParser.ts            DOMParser adapter (UI side)
  download.ts                 Blob download helper
  useAudioVitals.ts           hook: report -> ecgSynth
src/App.tsx                   state and layout
```

The export builders are pure functions of `AutopsyReport`, so they live in `forensics/` and get PBT coverage.

## Forensics

### Parser injection

```ts
export interface HtmlParser { parse(html: string): Document }
export function analyze(html: string, parser: HtmlParser): AutopsyReport
```

The browser passes a `DOMParser` adapter. Vitest passes a jsdom adapter. The engine references no global. Each organ is `(doc: Document, rawHtml: string) => OrganReport`.

### Safety

`analyze` wraps parsing and each organ in try/catch. A failing organ yields a `critical` finding `"<organ>.analyzer-error"`, never a throw. Input is truncated at 2 MB.

### Scoring (`scoring.ts`, the one clamp point)

- Penalty per finding: `fatal` 40, `critical` 20, `warning` 8, `healthy` 0.
- `organScore = clampInt(100 - sum(penalties), 0, 100)`.
- `vitality = clampInt(round(mean of 4 organ scores), 0, 100)`.
- Organ severity: score 0-39 `fatal`, 40-64 `critical`, 65-84 `warning`, 85-100 `healthy`.
- Triage from vitality: `<40` DOA, `40-64` CRITICAL, `65-84` UNSTABLE, `85-100` STABLE.

Monotonicity rule: a rule that fires on a present-but-poor element (e.g. bad title length, `warning`) must carry a smaller penalty than the "missing" rule for the same element (`critical`). So adding the element never lowers the score.

### Rules (id, severity)

| Organ | Rule | Severity |
|---|---|---|
| brain | `missing-title` | critical |
| brain | `title-length` (not 10-60) | warning |
| brain | `missing-description` | critical |
| brain | `description-length` (not 50-160) | warning |
| brain | `missing-og` (per missing tag) | warning |
| brain | `missing-canonical` | warning |
| brain | `missing-jsonld` / `invalid-jsonld` | warning / critical |
| brain | `low-content-density` (text/markup < 0.1) | warning |
| skeleton | `missing-h1` | critical |
| skeleton | `multiple-h1` | warning |
| skeleton | `heading-skip` | warning |
| skeleton | `missing-main` | critical |
| skeleton | `missing-nav`, `missing-header` | warning |
| skeleton | `missing-lang` | critical |
| skeleton | `img-missing-alt` (capped at 5 findings) | warning |
| circulatory | `dom-too-large` (>1500 nodes warning, >3000 fatal) | warning/fatal |
| circulatory | `deep-nesting` (>20 warning, >32 critical) | warning/critical |
| circulatory | `blocking-script` | critical |
| circulatory | `inline-bloat` (>50 KB total) | warning |
| circulatory | `img-no-dimensions`, `img-not-lazy` | warning |
| nervous | `input-no-label` | critical |
| nervous | `generic-link` (`click here`, `here`, `#`, empty) | warning |
| nervous | `button-no-name` | critical |
| nervous | `missing-viewport` | critical |

Per-element rules are capped at 5 findings each, so one noisy page cannot dominate.

### BPM and Cause of Death

- `DOA`: 0.
- Else linear within the band by Vitality (lower vitality means higher BPM): CRITICAL 120-160, UNSTABLE 90-110, STABLE 60-75. Rounded integer.
- `causeOfDeath`: `"<Organ> failure: <top finding message>"`. The top finding is the worst severity, then largest penalty, then rule id order. For STABLE: `"No terminal condition found."`.

### Case number

`CRN-` plus a 6-hex FNV-1a hash of the input. Deterministic, no time or randomness.

### Snippet evidence

`snippet.ts` takes an element's `outerHTML`, collapses whitespace, and truncates to 200 chars.

## Exhume endpoint (`api/exhume.ts`)

- `POST /api/exhume` with JSON `{url}`, 5 s timeout, 1.5 MB cap. Returns `{html, finalUrl, status, fetchTimeMs}` or `{ ok: false, code, message }`.
- Codes: `INVALID_URL`, `BLOCKED_HOST`, `TIMEOUT`, `TOO_LARGE`, `NOT_HTML`, `UPSTREAM_ERROR`.
- Allow only `http:`/`https:`. Block localhost, private and link-local ranges, and a hostname that resolves to one. Do not follow redirects blindly: re-check each hop (max 3).
- Timeout 5 s via `AbortController`. Read the body with a 1.5 MB cap. Require `content-type: text/html`.
- Stateless: nothing is stored or logged beyond the host.

## Audio (`ecgSynth.ts`)

```ts
interface EcgSynth {
  enable(): Promise<void>          // creates AudioContext on user gesture
  setRhythm(r: { bpm: number; triage: Triage }): void
  setMuted(m: boolean): void       // instant, ramps gain to 0
  stop(): void                     // clears timers, disconnects, closes context
}
```

- One master `GainNode`, `MASTER_MAX = 0.4`, any requested value clamped.
- Heartbeat: short 880 Hz sine blip with fast attack and ~80 ms decay, scheduled by a look-ahead scheduler at `60/bpm`.
- CRITICAL: adds an irregular blip (a second, higher tone off the beat).
- DOA: continuous 1 kHz sine at low gain, no beats.
- No audio is created before `enable()`. Starts muted.

## Components

- `App`: owns `report`, `selectedOrgan`, severity filter, modal state, `error`. Layout: CSS grid in one viewport.
- `ToeTagBar`: preset buttons, paste textarea, URL input, export button, audio toggle; pending and error states.
- `OrganMatrix`: four organ buttons with score badge, severity label and color. `aria-label`: "Brain, score 72, warning".
- `DomHologram3D`: three.js wireframe of the DOM, driven by the report, with an SVG fallback when WebGL is unavailable.
- `EcgMonitor`: Canvas, `requestAnimationFrame`. A pure `ecgSample(t, bpm, triage, vitality)` function produces y values (unit-testable). Includes a visually hidden summary.
- `FindingsDossier`: filter by organ and severity, list sorted by severity, each item shows rule, message, highlighted evidence, fix.
- `ResurrectionModal`: previews of the two exports, downloads, focus trap, Escape.
- `severityStyle.ts`: maps severity to token class, label and icon.
- `useAudioVitals` (`src/lib`): hook that starts, mutes and stops `ecgSynth` from the report.

Design tokens come from `design-system.md` via Tailwind `@theme`.

## Export formats

`DOMortem-certificate.md`: header (case, triage, vitality, BPM), cause of death, organ table, findings by organ.

`DOMortem-resurrect.spec.md`:

```
# Resurrection Spec: <caseNumber>
## Requirements
### R<n>. <organ>: <rule title>
- WHEN <condition> THE page SHALL <fix>   (evidence: `<snippet>`)
## Tasks
- [ ] <n>. <fix> (<organ>, <severity>)
```

Order: fatal, critical, warning. Healthy findings are skipped.

## Correctness properties

| # | Property | Applies to |
|---|---|---|
| P1 | `analyze` never throws on any string | engine, each organ |
| P2 | Scores are integers in `[0, 100]` | engine |
| P3 | Same input gives deeply equal report | engine |
| P4 | Adding `<title>`, meta description, or `<main>` never lowers brain/brain/skeleton score | engine |
| P5 | Triage matches the vitality thresholds exactly | scoring |
| P6 | BPM lies in the band of its triage | scoring |
| P7 | Export builders are deterministic and mention every non-healthy finding | export |
| P8 | Synth master gain never exceeds 0.4 | audio |

## Error handling

- Fetch error: inline error in the Toe Tag bar, previous report kept.
- Analyzer error: synthetic finding, never a crash.
- Audio unsupported: hide the audio control, show "Audio unavailable".

## Testing

Vitest, with jsdom for DOM. PBT on `src/forensics/` as in `testing-pbt.md`. Example tests for the preset corpses, the SSRF guard, `ecgSample`, and the synth gain clamp (with a mocked `AudioContext`). One smoke test renders `App` with a preset.
