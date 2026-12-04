# Deploy: DOMortem on Vercel (production)

- Live URL: https://coroner-nu.vercel.app
- Deployment: https://coroner-h3w8cwrtb-ralvyathayas-projects.vercel.app
- Vercel user: ralvyathaya
- Build: `npm run build` passed. `npx vercel deploy --prod --yes` Ready in 19s.
- No vercel.json needed. No source files changed. No git commit or push.

## Live tests
- GET / -> 200
- POST /api/exhume {"url":"http://info.cern.ch"} -> 200, JSON keys: html, finalUrl, status, fetchTimeMs
- POST /api/exhume {"url":"http://localhost"} -> 400 {"error":{"code":"BLOCKED_HOST","message":"That host is not allowed."}}

## Problems
- None. Not checked in a browser (UI, audio, ECG).
- JS bundle is 807 kB (Vite size warning only).
