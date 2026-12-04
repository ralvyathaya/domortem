# DOMortem MVP: Tasks

One sprint. Do in order. PBT tasks are marked **[PBT]**.

- [x] 1. Project setup
  - Configure Tailwind via `@tailwindcss/vite`, add design tokens in `src/index.css` (`@theme`), add Vitest config (`environment: 'node'`, jsdom per-file for UI tests), fonts, and `npm test` script.
  - _Requirements: R4.6, R6_

- [x] 2. Forensics core
  - [x] 2.1 `src/forensics/types.ts` (types from `architecture.md` plus `Triage`, `bpm`, `causeOfDeath`) and `parser.ts` (`HtmlParser`).
    - _R2.1, R2.2_
  - [x] 2.2 `scoring.ts`: penalties, `clampInt`, organ score, vitality, triage, BPM, case hash.
    - _R2.8-R2.10_
  - [x] 2.3 **[PBT]** `scoring.test.ts`: P2 (bounds on arbitrary finding lists), P5 (triage thresholds), P6 (BPM bands).
    - _R2.8-R2.10_
  - [x] 2.4 `snippet.ts` evidence helper.
    - _R2.7_

- [x] 3. Organ analyzers
  - [x] 3.1 `brain.ts`
    - _R2.3_
  - [x] 3.2 `skeleton.ts`
    - _R2.4_
  - [x] 3.3 `circulatory.ts`
    - _R2.5_
  - [x] 3.4 `nervous.ts`
    - _R2.6_
  - [x] 3.5 `engine.ts`: orchestrate, try/catch per organ, 2 MB truncation, cause of death.
    - _R2.1, R2.11, R2.12_
  - [x] 3.6 **[PBT]** `arbitraries.ts` (random strings, tag soup, structured HTML builder) and `engine.pbt.test.ts` with a jsdom parser:
    - P1 crash-freedom, P2 bounded scores, P3 determinism, P4 monotonicity (`<title>`, meta description, `<main>`), 200 runs each.
    - _R6.1_

- [x] 4. Preset Corpses
  - [x] 4.1 `src/data/corpses.ts`: three realistic self-contained HTML strings with metadata.
    - _R1.1, R1.2_
  - [x] 4.2 Example test: healthy vitality >= 85 (STABLE), broken SaaS in `CRITICAL`/`UNSTABLE` range, legacy e-commerce < 40 (DOA). Tune rules or corpses until true.
    - _R1.2_

- [x] 5. Exporter
  - [x] 5.1 `forensics/export.ts`: `buildDeathCertificate`, `buildResurrectSpec`.
    - _R5.2-R5.4_
  - [x] 5.2 **[PBT]** P7: deterministic output and every non-healthy finding id appears in the spec.
    - _R5.3, R5.4_

- [x] 6. Exhume endpoint
  - [x] 6.1 `api/exhume.ts` with URL validation, SSRF guard, timeout, size cap, content-type check, error codes.
    - _R1.4-R1.6_
  - [x] 6.2 **[PBT]** Property: URLs with a non-http scheme, or a private/loopback host (generated with `fc.ipV4()` in blocked ranges), are always rejected. Example tests for timeout and oversize using a mocked `fetch`.
    - _R1.6_

- [x] 7. Audio
  - [x] 7.1 `src/audio/ecgSynth.ts` with enable, setRhythm, setMuted, stop; gain clamp 0.4.
    - _R3.4-R3.6_
  - [x] 7.2 **[PBT]** P8: for any numeric requested gain (including NaN and Infinity) the master gain is `<= 0.4`. Use a mocked `AudioContext`. Example test: `stop()` disconnects and closes.
    - _R3.4, R3.6_

- [x] 8. UI
  - [x] 8.1 `browserParser.ts`, `download.ts`, `App.tsx` layout (one viewport) and state.
    - _R4.1, R4.4, R4.7_
  - [x] 8.2 `ToeTagBar.tsx`: presets, paste, URL, validation, error state.
    - _R1_
  - [x] 8.3 `OrganMatrix.tsx` and `DomHologram3D.tsx`: organ grid, 3D hologram with SVG fallback, badges, keyboard, aria labels.
    - _R4.2, R4.6_
  - [x] 8.4 `EcgMonitor.tsx` and pure `ecgSample`, with reduced-motion handling. `src/lib/useAudioVitals.ts` wires the synth to the audio enable and mute controls.
    - _R3.1-R3.3, R3.5, R3.7_
  - [x] 8.5 **[PBT]** `ecgSample` is finite and within `[-1, 1]` for any bpm, time, and vitality; DOA is constant (flat).
    - _R3.2, R3.3_
  - [x] 8.6 `FindingsDossier.tsx`: organ and severity filters, evidence, fix text.
    - _R4.3, R4.4_
  - [x] 8.7 `ResurrectionModal.tsx`: previews, downloads, focus trap, Escape.
    - _R5.1, R5.5_

- [ ] 9. Verify and polish
  - [x] 9.1 One smoke test: render `App`, click a preset, see triage and findings.
    - _R4_
  - [ ] 9.2 Run `npm test`, `tsc -b`, `npm run build`. Check keyboard path and contrast by hand. Fix failures.
    - _R4.6, R6_

## Cut line

If time runs short, drop in this order: 6.2 example tests, 9.1, JSON-LD validity check, `deep-nesting` critical tier. Never drop the PBT in 3.6.
