# DOMortem Testing: Property-Based Testing

## Mandate

All code in `src/forensics/` is tested with Vitest and `fast-check`. Tests live next to the code as `*.test.ts`. Forensics tests run in the Node/jsdom environment, never against a real browser.

## Required invariants for every forensic analyzer

1. **Crash-freedom.** Arbitrary random or malformed strings never throw. Use `fc.string()`, `fc.fullUnicodeString()`, and tag-soup generators (unclosed tags, nested garbage, huge attributes).
2. **Bounded scoring.** Every organ score and the total vitality score is an integer in `[0, 100]`. Check with `Number.isInteger` and range bounds.
3. **Determinism.** The same HTML input always produces deeply equal `AutopsyReport` outputs (`toEqual`). No time or randomness in output.
4. **Monotonicity.** Adding a missing `<title>`, `<meta name="description">`, or `<main>` landmark never decreases the matching organ's score (`brain` for title and description, `skeleton` for `<main>`).

## Conventions

- One property file per analyzer, plus one for the top-level `analyze()`.
- Keep shared generators in `src/forensics/__tests__/arbitraries.ts`.
- Run at least 200 runs per property (`{ numRuns: 200 }`).
- When a property fails, add the shrunk counterexample as a fixed regression test.
- Also assert on the three Preset Corpses: the healthy site scores higher than the broken SaaS page, and the broken page scores higher than or equal to the bloated legacy page where the rules say so.
- New analyzer rule: add it only with its property tests passing.
