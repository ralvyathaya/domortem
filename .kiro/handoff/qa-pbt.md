# QA PBT report: forensic engine

Result: all properties pass. No engine bug found. No engine file edited.

## Files changed (only `src/forensics/__tests__/`)
- `arbitraries.ts`: added `analyzeClosing(h)`, which closes the JSDOM window after analyze (fixes the memory leak that hit ~5.4 GB).
- `forensics.pbt.test.ts`: `run` now uses `analyzeClosing`; `vi.setConfig({ testTimeout: 180_000 })` so heavy tests do not hit the 5 s default.
- `monotonicity.pbt.test.ts` (new): monotonicity for all 4 organs and the preset score bands.

## Properties

| # | Property | Result |
|---|---|---|
| 1 | Crash-freedom: arbitrary strings, tag soup, NULs, empty/whitespace, deep (2000) and wide (6000) DOMs, 2MB+, non-string input, throwing parser | pass |
| 2 | Organ scores, vitality, bpm, triage, caseNumber are valid integers in range | pass |
| 3 | Determinism (report and spec/certificate strings) | pass |
| 4a | brain: adding title / meta description / canonical / OG tags never lowers brain | pass (4 tests, 50 runs each) |
| 4b | skeleton: adding `<main>` / `lang` on html / `alt` on img never lowers skeleton | pass (3 tests) |
| 4c | circulatory: adding `defer` to head script / width+height / `loading="lazy"` on img never lowers circulatory | pass (3 tests) |
| 4d | nervous: adding viewport meta / `<label for>` / aria-label on empty button never lowers nervous | pass (3 tests) |
| 4e | Older title/description/main monotonicity (200 runs, includes tag soup bases) | pass |
| 5 | legacy-ecommerce 25-35 DOA (31); broken-saas 55-65 CRITICAL (61); healthy-baseline 92-98 STABLE (98) | pass |

Monotonicity tests use the structured page generator. Each one skips (`fc.pre`) cases where the defect is absent or the edit changes nothing. Monotonicity runs use 50 runs (per steering, to save memory); older properties keep their original runs.

## Failures
None final. One earlier full run (`src/forensics api`) showed `1 failed | 49 passed`. It did not repeat in 4 later runs (3 repeated, 1 full). Likely cause: the 5 s default timeout under host memory pressure (the UI worker saw the same). The fix is the explicit timeout above. The failing test name and seed were not captured, so this diagnosis is not proven.

## Exact output lines
- `npx vitest run src/forensics api --maxWorkers=1 --no-file-parallelism`: `Test Files 3 passed (3)` / `Tests 50 passed (50)`
- `npx vitest run --maxWorkers=1 --no-file-parallelism` (all files, after the timeout fix, free memory ~6.5 GB): `Test Files 6 passed (6)` / `Tests 57 passed (57)`
- `npx tsc --noEmit`: no output, exit 0
- `npx tsc -b`: no output, exit 0

## Not checked
Browser run; invalid JSON-LD still can lower brain on a page that had none (known gap, no test added since adding JSON-LD is not in the requested set).
