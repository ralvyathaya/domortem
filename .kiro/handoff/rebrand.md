# DOMortem rebrand handoff

## Files changed
- index.html (title, meta description)
- package.json (name -> domortem)
- README.md (rewritten)
- src/App.tsx (wordmark DOMortem + tagline)
- src/App.smoke.test.tsx (preset picked by /e-commerce|legacy/i)
- src/components/ResurrectionModal.tsx (DOMortem-certificate.md, DOMortem-resurrect.spec.md, in downloads and tab labels)
- .kiro/steering/{architecture,design-system,testing-pbt}.md (brand text)
- .kiro/hooks/coroner-ui-audit.kiro.hook (brand text; file name kept)
- .kiro/specs/coroner-mvp/{requirements,design,tasks}.md (brand text; exhume API -> POST, {url}, 5 s, 1.5 MB, {html, finalUrl, status, fetchTimeMs}; export names)
- src/audio/*: no brand text, unchanged.

## Remaining "coroner" hits (content, case-insensitive, outside node_modules)
- api/exhume.ts:177 user-agent 'CORONER-exhume/1.0' (other worker owns api/)
- vite.config.ts:9 plugin name 'coroner-exhume-dev-api' (other worker owns it)
- Paths only, no text: folder .kiro/specs/coroner-mvp, file .kiro/hooks/coroner-ui-audit.kiro.hook, project folder coroner (kept; spec folder must not be renamed).

## Output
- `npx tsc -b`: exit 0, no errors
- `npx vitest run src/App.smoke.test.tsx src/audio src/components --maxWorkers=1 --no-file-parallelism`: Test Files 3 passed (3), Tests 7 passed (7)
