# Repository Verification & Constraints

## Single Verification Command

```bash
bash scripts/check.sh
```

## Implicit Constraints
- Pure local-first PWA: zero backend servers, zero third-party telemetry, zero unauthorized scraping, all user data stays in local IndexedDB.
- GitHub Pages subpath compatibility: `vite.config.ts` defaults to `VITE_BASE || './'`; `manifest.webmanifest`, `sw.js`, and icons must remain relative paths.
- Financial calculation integrity: `src/engine/*` must never emit `NaN`, `Infinity`, double-counted ad/refund costs, or confuse gross margin with markup; platform templates and cases must remain clearly labeled as editable example / simulation data.
- Missing scoring dimensions remain `null` ("待补充") and are excluded from effective weight denominator rather than coerced to 0 or 100.
