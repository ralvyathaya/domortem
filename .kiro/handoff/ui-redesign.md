# UI redesign handoff

## Files changed (all under `coroner/`)
- `src/index.css` (tokens, backdrop, keyframes), `index.html` (theme-color)
- `src/App.tsx`, `src/App.smoke.test.tsx`
- `src/components/ToeTagBar.tsx` (rewritten header; POST /api/exhume + error messages kept verbatim)
- `src/components/EcgMonitor.tsx` (`ecgSample` unchanged; audio UI removed)
- `src/components/OrganMatrix.tsx` (new; replaces deleted `OrganDiagram.tsx`)
- `src/components/FindingsDossier.tsx`, `src/components/severityStyle.ts`
- `src/components/DomHologram3D.tsx` (new)
- `src/lib/useAudioVitals.ts` (new; opt-in audio hook, moved out of EcgMonitor so the header owns the toggle)
- Not touched: `src/forensics`, `src/audio`, `src/data`, `api/`.

## Brief points
1. Palette: canvas #07080A, panel #0D0F14, 1px #1E232D border, inner top highlight rgba(255,255,255,0.03), text #ECE8E0/#848C9B; accents only for triage. Tokens in `index.css` `@theme`. Dot grid + scanlines on `body::before`, opacity 0.035, pointer-events none.
2. AA deviations: metadata text uses `--color-meta` #767E8F (the brief's #4B5260 is 2.3:1; kept as decorative `--color-faint`). Small crimson text uses `--color-crimson-hi` #F2525F (#E52E3D is ~4.4:1). Fills and borders use the brief's crimson.
3. Type: Inter headings, JetBrains Mono for metrics, IDs, snippets; tabular-nums on `.font-mono`.
4. Toe Tag Bar: DOMortem badge, blinking LED + status (AUTOPSY READY / DISSECTING DOM... / FLATLINE DETECTED / CRITICAL ARRHYTHMIA / VITALS UNSTABLE / VITALS STABLE), `CASE #DM-2026-<HEX>` from `caseNumber` (shown from xl width); URL bar + EXHUME; pills `[1] DOA Store`, `[2] Critical SaaS`, `[3] Resurrected` (keys 1-3 also work); Paste HTML modal (focus trap, Escape); AUDIO VITALS toggle with live bars; EXPORT KIRO SPEC opens the existing modal.
5. Left 38%: ECG canvas (millimeter grid, fading phosphor trail, bright leading dot, big BPM, vitality /100, triage stamp), hologram (clamp 150-220px), 2x2 organ matrix (sparkline whose amplitude = score, integer score, defect count, active border).
6. Right 62%: Cause of Death banner, filter ALL/FATAL/CRITICAL/WARNING + organ chip, expandable cards (first 4 open), severity pill, organ, syntax-colored snippet, REMEDIATION PROTOCOL.
7. Boot: "DISSECTING DOM..." 400ms, then preset 1 auto-runs.
8. Motion/a11y: transitions on controls, focus rings, reserved space (error popover is absolute, no shift), reduced-motion rule in CSS and in ECG/hologram. Audio never autoplays.
9. Hologram: procedural Three.js only (icosahedron wireframe core, 4 tilted rings with nodes, sweeping plane). Colors from vitality; <40 vertex jitter and ring wobble; >=85 steady spin. Selected node scales and camera drifts toward it; click node selects. Disposes geometry, materials, renderer, ResizeObserver, rAF, listener. No WebGL: SVG schematic. Pixel ratio cap 1.5, no shadows or post-processing.

## Hologram line count
`DomHologram3D.tsx`: 193 lines.

## Verification output
- `npx tsc --noEmit`: exit 0, no output.
- `npx tsc -b`: exit 0, no output.
- `npx vitest run --maxWorkers=1 --no-file-parallelism`: `Test Files 6 passed (6)`, `Tests 57 passed (57)`, Duration 52.00s. (One earlier run had 2 timeouts at 5000ms in `src/forensics/__tests__/forensics.pbt.test.ts` under load; the rerun passed.)
- `npm run build`: `✓ 2230 modules transformed.` ... `✓ built in 1.56s` (only warning: JS chunk 807 kB > 500 kB, from three).

## Not checked
No browser: visuals, 60fps, ECG trail look, real WebGL rendering, node click, camera focus, audio and keyboard flow are untested. Only the SVG fallback path runs in tests. Contrast ratios computed by hand, not by tool. Hologram first-load bundle is not code-split.
