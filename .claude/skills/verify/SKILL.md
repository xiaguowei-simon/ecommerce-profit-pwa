---
name: verify
description: Verify the built ecommerce-profit-pwa workbench end-to-end against a live preview server.
---

# Verification Procedure

1. Run `bash scripts/check.sh` and confirm exit code `0`.
2. Start local preview via `npm run preview -- --port 4173 --strictPort`.
3. Open `http://localhost:4173/` in a browser at desktop (`1280x800`) and mobile (`390x844`) viewports.
4. Verify zero console errors and zero broken asset requests.
5. Exercise a happy path (load sample product into Profit Calculator, toggle "查看公式", switch to Reverse Pricing, Ad Calculator, Multi-Platform, Cross-Border, Cases one-click clone, Report PNG preview).
6. Exercise an edge/empty state (e.g. Reverse Pricing with 80% target net margin + 30% platform fee → verify explicit mathematical infeasibility alert with zero NaN/Infinity; or empty search state in Products).
