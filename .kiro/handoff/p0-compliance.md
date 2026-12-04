# P0 compliance handoff

## Status: all done except `.kiro/settings/mcp.json` (blocked, see below)

## git
`git init` done at the coroner folder. No commit, no remote. `.kiro/` is not ignored. `node_modules` and `dist` are ignored (`.gitignore` lines 10 and 11).

`git status --short` (trimmed):
```
?? .kiro/
?? LICENSE
?? api/
?? src/
```

## Renamed
- `.kiro/specs/coroner-mvp/` -> `.kiro/specs/domortem-mvp/`
- `.kiro/hooks/coroner-ui-audit.kiro.hook` -> `.kiro/hooks/domortem-ui-audit.kiro.hook`

## Changed
- `package.json`: added `"license": "MIT"`.
- `.kiro/steering/design-system.md`: token table now matches `src/index.css` `@theme` (adds Meta, Faint, Ice, Crimson Hi).
- `.kiro/hooks/domortem-ui-audit.kiro.hook`: palette in the prompt matches the real tokens. File still parses as JSON.
- `.kiro/specs/domortem-mvp/design.md`: file layout, component section, data flow, smoke-test note now describe the real files (ToeTagBar, EcgMonitor, OrganMatrix, DomHologram3D, FindingsDossier, ResurrectionModal, severityStyle, useAudioVitals, App). Layout also fixes `export.ts` -> `resurrectionSpec.ts`.
- `.kiro/specs/domortem-mvp/tasks.md`: tasks 8.1-8.7 and 9.1 use real names. All checks kept.

## Created
- `LICENSE` (MIT, Copyright (c) 2026 Ralvy Athaya Zahran)
- `.kiro/agents/pathologist-engine.json`, `clinical-ui.json`, `qa-mortician.json`

## Agent format source
https://kiro.dev/docs/custom-agents/configuration-reference/ (the CLI URL redirects here). JSON files with fields `name`, `description`, `prompt`, `tools`, `resources` (`file://`), `permissions.rules` (capability, match, effect), `includeMcpJson`. `allowedTools` is marked legacy in that page, so `permissions.rules` is used instead. All three files parse with `ConvertFrom-Json`. `qa-mortician` has no `includeMcpJson`.

## MCP: NOT WRITTEN
My write to `.kiro/settings/mcp.json` was blocked by a Kiro Crew policy (write-protected config path). I did not work around it. The owner should create the file with this content:

```json
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"]
    },
    "fetch": {
      "command": "uvx",
      "args": ["mcp-server-fetch"]
    }
  }
}
```

Checks I ran:
- `npx`: found at `C:\Program Files\nodejs\npx.ps1`. `npm view @upstash/context7-mcp version` -> 4.9.3.
- `uvx`: found at `C:\Users\RALVY\AppData\Local\hermes\bin\uvx.exe`. `uvx mcp-server-fetch --help` printed usage and installed 47 packages.
- No API keys or secrets.

## Remaining "coroner" text in `.kiro` (excluding handoff)
None. The word "workbench" remains in `architecture.md` line 3 and `requirements.md` line 51 as a generic noun, not the old component name.

## Check results
- `npx tsc -b`: exit 0, no output.
- `npx vitest run --maxWorkers=1 --no-file-parallelism`: `Test Files  6 passed (6)`, `Tests  57 passed (57)`.
- `npm run build`: `built in 1.15s`, exit 0 (only the usual chunk-over-500 kB warning).

Free memory before checks: 3266536 KB.
