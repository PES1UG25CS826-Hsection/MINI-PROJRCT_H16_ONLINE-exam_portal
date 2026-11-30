# NFR-06 Browser Compatibility

**Requirement:** the web client works on the latest two major versions of Chrome, Firefox, Edge and Safari, and is usable from 360 px wide.
**Status:** **Partial.** Chrome and Edge are tested; Firefox and Safari are not.

## Automated browser tests

File: `frontend/tests/browser/portal.spec.js`. The tests run against the **real API and database**, not stubbed responses.

| # | Test | What it checks |
|---|---|---|
| 1 | Sign-in page is accessible and rejects a wrong password | Clear error message; axe accessibility scan |
| 2 | New students can register and land on their dashboard | Full registration → sign-in flow |
| 3 | Student dashboard is accessible and fits a 360 px screen | No horizontal scroll at 360 × 780; axe scan |
| 4 | Teacher can open an exam and its publish checklist | Teacher pages render; axe scan |
| 5 | Admin sees the portal overview and user list | Admin pages render |

## Browser matrix

| Browser | Version | Result | Date |
|---|---|---|---|
| Google Chrome (Chrome for Testing) | 153.0.8010.12 | **5 / 5 passed** | 30 Nov 2026 |
| Microsoft Edge | 157.0.4341.60 | 4 / 4 passed (earlier test set, stubbed API) | 20 Nov 2026 |
| Mozilla Firefox | — | Not tested | — |
| Apple Safari | — | Not tested (needs a Mac or iPhone) | — |

The pages were also used manually in Chrome at desktop and phone widths while the frontend was built. Screenshots are in [`../../6-demo/screenshots/`](../../6-demo/screenshots/), including `mobile-exam.png` at phone width.

## How to run

```bash
cd frontend
npm ci
npx playwright install chromium firefox webkit
# API must be running on :8080 with DEMO_ACCOUNTS_ENABLED=true
npm run test:browser                      # Chromium
PW_CHANNEL=msedge npm run test:browser    # installed Microsoft Edge
```

To close this requirement, add `firefox` and `webkit` (Safari engine) projects to `playwright.config.js`, run them, and fill in the table above.
