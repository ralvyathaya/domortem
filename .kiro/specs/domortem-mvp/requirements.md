# DOMortem MVP: Requirements

DOMortem audits a page's HTML, shows its vitals on a live ECG, and exports a plan to fix it. All rules in `.kiro/steering/` apply.

## Glossary

- **Corpse**: an HTML document under examination.
- **Vitality**: overall integer score, 0-100.
- **Triage**: `DOA` (<40), `CRITICAL` (40-64), `UNSTABLE` (65-84), `STABLE` (85-100).
- **Organ**: one of `brain`, `skeleton`, `circulatory`, `nervous`.

## R1. Input intake (Toe Tag)

User story: As a user, I want to start an autopsy in three ways, so I can try DOMortem fast.

1. WHEN the user picks a Preset Corpse, THE app SHALL run the autopsy with no network call.
2. THE app SHALL offer exactly three presets: bloated legacy e-commerce, broken SaaS landing, healthy baseline.
3. WHEN the user pastes HTML and submits, THE app SHALL analyze it.
4. WHEN the user submits a public `http(s)` URL, THE app SHALL call `POST /api/exhume` with JSON `{url}` (5 s timeout, 1.5 MB cap, response `{html, finalUrl, status, fetchTimeMs}`) and analyze the returned HTML.
5. IF the fetch fails, times out (5 s), is blocked, returns non-HTML, or exceeds 1.5 MB, THEN THE app SHALL show a clear error and keep the previous report.
6. THE `/api/exhume` endpoint SHALL reject non-`http(s)` URLs and private/loopback/link-local hosts (SSRF guard).
7. IF input is empty, THEN THE app SHALL show a validation message and not analyze.

## R2. Forensic dissection engine

User story: As a user, I want a typed report, so the UI and export read the same facts.

1. THE engine SHALL live in `src/forensics/`, with `engine.ts` orchestrating `brain.ts`, `skeleton.ts`, `circulatory.ts`, `nervous.ts`.
2. THE engine SHALL return an `AutopsyReport` (see `architecture.md` types) plus `triage`, `bpm`, and `causeOfDeath`.
3. **Brain** SHALL check: title presence and length (10-60 chars), meta description (50-160 chars), OpenGraph tags (`og:title`, `og:description`, `og:image`), canonical link, JSON-LD (present and valid JSON), semantic content density (text length vs. markup length).
4. **Skeleton** SHALL check: exactly one `<h1>`, heading level skips, `<main>`, `<nav>`, `<header>` landmarks, `lang` on `<html>`, `alt` on every `<img>`.
5. **Circulatory** SHALL check: DOM node count, max nesting depth, render-blocking `<script>` in `<head>` (no `async`, `defer`, or `type=module`), oversized inline `<style>`/`<script>` bytes, `<img>` missing `width`/`height` or `loading="lazy"`.
6. **Nervous** SHALL check: inputs without a label, empty or generic anchors (`click here`, `here`, `#`), buttons without an accessible name, missing viewport meta.
7. Each finding SHALL carry id, organ, severity, message, DOM snippet evidence (max 200 chars), and an exact fix.
8. Organ scores and Vitality SHALL be integers in `[0, 100]`.
9. Triage SHALL follow the thresholds in the glossary.
10. BPM SHALL be deterministic from Vitality: `DOA` 0; `CRITICAL` 120-160; `UNSTABLE` 90-110; `STABLE` 60-75.
11. Cause of Death SHALL name the worst organ and its top finding in one sentence.
12. THE engine SHALL NOT throw on any string input, and SHALL be deterministic.

## R3. Live vitals monitor and audio

1. THE monitor SHALL draw an ECG trace on a Canvas at 60 fps via `requestAnimationFrame`.
2. Rhythm SHALL map to triage: `STABLE` regular sinus; `UNSTABLE` slightly fast; `CRITICAL` fast with irregular spikes; `DOA` flatline.
3. Trace speed and amplitude SHALL scale with Vitality; the BPM readout SHALL match the report.
4. THE audio synth (`src/audio/ecgSynth.ts`) SHALL generate heartbeat pulse, arrhythmia blip, and flatline tone procedurally, with master gain `<= 0.4` and no audio files.
5. Audio SHALL be muted until the user clicks "Enable Audio Vitals". A mute toggle SHALL silence it instantly.
6. WHEN the component unmounts or the report changes, THE synth SHALL stop cleanly (nodes disconnected, no leaks).
7. WHILE `prefers-reduced-motion` is set, THE monitor SHALL slow the sweep and keep BPM text visible.

## R4. Autopsy workbench UI

1. THE screen SHALL fit one viewport on desktop with no page scroll; only the findings list scrolls.
2. Left column: organ diagram (4 keyboard-focusable organs, each with a color-coded score badge) and the ECG monitor.
3. Center/right: findings dossier with Organ and Severity filters, DOM evidence in monospace, and fix text.
4. Selecting an organ SHALL filter the dossier to it. Filters SHALL be clearable.
5. THE header SHALL show case number, triage, Vitality, BPM, and Cause of Death.
6. THE UI SHALL read only `AutopsyReport` and follow `design-system.md` (tokens, WCAG AA, keyboard use, text alternatives).
7. Before any autopsy, THE UI SHALL show an empty state that points to the Toe Tag.

## R5. Resurrection plan exporter

1. WHEN the user clicks "Export", THE app SHALL open a modal with previews of two files.
2. THE app SHALL download `DOMortem-certificate.md`: case number, triage, Vitality, BPM, per-organ scores, Cause of Death, all findings with evidence.
3. THE app SHALL download `DOMortem-resurrect.spec.md`: structured requirements and tasks, one requirement and one task per finding, grouped by organ, ordered by severity.
4. The export SHALL be generated only from `AutopsyReport` and be deterministic.
5. The modal SHALL trap focus, close on Escape, and return focus to the trigger.

## R6. Quality

1. `src/forensics/` SHALL satisfy the four PBT invariants in `testing-pbt.md`.
2. `src/forensics/` SHALL import nothing from React, `audio`, or `components`, and use no browser globals.
