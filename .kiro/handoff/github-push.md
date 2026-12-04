# GitHub push

- Repo: https://github.com/ralvyathaya/domortem
- Visibility: PUBLIC
- Description: Post-Mortem Forensics for Dying Websites
- License: MIT file `LICENSE` is in the repo. GitHub's `licenseInfo` still read null right after the push (detection can lag). Re-check later.
- `.kiro/` on remote: yes (agents, handoff, hooks, specs, steering). Not ignored.
- `.kiro/settings/mcp.json`: does not exist, so it was not pushed. The owner must create it by hand (see `.kiro/handoff/p0-compliance.md`).
- `.gitignore`: added `.env` and `.env.*`. No secret files were in the 62 committed files.
- Commit: "Initial commit: DOMortem" on `main`. No force push.
