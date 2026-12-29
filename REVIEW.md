# Code Review Standards

## Fatal Failure Criteria
- Any calculation returning `NaN`, `Infinity`, silent negative nonsense, double-counted refund/return or ad costs, or conflating gross margin with markup.
- Breaking GitHub Pages subpath loading (introducing hardcoded root-absolute `/assets/` or `/sw.js` paths).
- Labeling example platform rates or simulated cases as live official data, or uploading user data externally.
- Coercing missing 15-dimension scores to 0 or 100 instead of preserving "待补充".

## Review Rules
- Cite exact `file:line` evidence for every finding.
- Skip items already enforced by `bash scripts/check.sh` (TypeScript, unit tests, JSON syntax, build artifacts).
- Limit pure style nits to at most 5 items.
