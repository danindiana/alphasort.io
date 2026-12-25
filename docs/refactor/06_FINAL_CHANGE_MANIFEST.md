# AlphaSort — Final Refactor Change Manifest

**Initiative:** AlphaSort Institutional Website Refactoring Initiative  
**Release:** `v3.4.0`  
**Baseline Commit:** `4a05a81`  
**Date:** 2026-12-24

---

## 1. Execution Requirements Traceability Matrix

| # | Requirement | Status | Implementation Artifacts |
| :---: | :--- | :--- | :--- |
| 1 | Audit existing repo, deployed site, routes, dependencies, content architecture, cryptographic boundaries & interactivity | **Completed** | `docs/refactor/01_PRE_REFACTOR_AUDIT.md` |
| 2 | Capture baseline screenshots, performance measurements, a11y results & browser E2E before edits | **Completed** | `docs/refactor/baseline_metrics.json`, `docs/refactor/screenshots/before/*.png` |
| 3 | Centralized source of truth for all 14 verticals, descriptions, maturity, benchmarks & claims | **Completed** | `data/catalog.json`, `data/verification-registry.json`, `generate_vertical_pages.py` |
| 4 | Public platform architecture section explaining shared deterministic core vs industry implementations | **Completed** | `index.html` (`#platform`), `css/styles.css` |
| 5 | Organize portfolio into coherent product families while preserving all 14 verticals & stable URLs | **Completed** | `data/catalog.json` (`4` product families), `index.html` (`.family-grid` + all 14 `/verticals/<slug>/` routes preserved) |
| 6 | Expand individual product pages with meaningful non-confidential Problem, Solution, Integration, Safety Interlock, Evaluation & Maturity | **Completed** | All 14 `verticals/<slug>/index.html` portals regenerated from `data/catalog.json` with `.pre-nda-overview` above NDA gate |
| 7 | Create public Verification Center & machine-readable benchmark registry distinguishing 5 evidence classes | **Completed** | `verification/index.html`, `js/verification-app.js`, `data/verification-registry.json`, `sitemap.xml` |
| 8 | Upgrade power & thermal calculator with transparent assumptions, adjustable inputs & exportable summaries | **Completed** | `index.html` (`#efficiency`), `js/sandbox-app.js` (family, sites 1–50, PUE 1.15–1.60, tariff $0.08–$0.30/kWh, `.md` & `.json` export) |
| 9 | Develop non-proprietary public WebAssembly demonstration using synthetic workloads | **Completed** | `wasm/sandbox.rs`, `assets/wasm/sandbox.wasm` (`4.1 KB`), `js/sandbox-app.js`, `index.html` (`#sandbox`) |
| 10 | Improve enterprise briefing, design-partner engagement & shadow-mode evaluation workflows | **Completed** | `index.html` (`#briefing` Evaluation Readiness selector + 3-phase shadow track), `js/app.js` |
| 11 | Refine design system, typography, accessibility, responsive layouts, navigation & interaction states | **Completed** | `css/styles.css`, `css/vertical.css`, `index.html`, `verification/index.html` (`0 px` mobile overflow, unbroken headings, tabular numerals) |
| 12 | Independently assess NDA vault & ensure all security claims accurately reflect threat model | **Completed** | `docs/refactor/03_SECURITY_REVIEW_AND_THREAT_MODEL.md`, updated NDA gate copy across all 18 portals + `/verification/`, CI guard in `verify_site.py` |
| 13 | Consolidate reusable frontend components without unnecessary dependencies | **Completed** | `js/ui-core.js` (shared theme, mobile nav, DOM helpers, download/clipboard), `js/app.js` compacted (`29.9 KB` -> `15.5 KB`) |
| 14 | Preserve strict CSP, local processing, zero tracking & zero third-party scripts | **Completed** | Verified across all 21 HTML pages (`0` inline styles/scripts/handlers, `0` 3rd-party requests in Chromium E2E) |
| 15 | Implement automated functional, visual, privacy, security & performance regression tests | **Completed** | `scripts/verify_site.py`, `scripts/e2e_browser_check.py`, `docs/refactor/04_PERFORMANCE_AND_A11Y_REPORT.md` |

---

## 2. Required Deliverables Checklist

| # | Deliverable | Path | Status |
| :---: | :--- | :--- | :--- |
| 1 | Pre-refactor technical audit | `docs/refactor/01_PRE_REFACTOR_AUDIT.md` | **Completed** |
| 2 | Prioritized implementation plan | `docs/refactor/02_IMPLEMENTATION_PLAN.md` | **Completed** |
| 3 | Refactored repository | `alphasort.io` + synced `generate_vertical_pages.py` | **Completed** |
| 4 | Before-and-after screenshots | `docs/refactor/screenshots/{before,after}/*.png` | **Completed** |
| 5 | Functional & accessibility test reports | `docs/refactor/04_PERFORMANCE_AND_A11Y_REPORT.md` | **Completed** |
| 6 | Performance comparison | `docs/refactor/04_PERFORMANCE_AND_A11Y_REPORT.md` + `{baseline,after}_metrics.json` | **Completed** |
| 7 | Claim-provenance registry | `data/verification-registry.json` + `verification/index.html` | **Completed** |
| 8 | Security review findings | `docs/refactor/03_SECURITY_REVIEW_AND_THREAT_MODEL.md` | **Completed** |
| 9 | Updated documentation | `README.md` + `docs/refactor/*` | **Completed** |
| 10 | Deployment & rollback instructions | `docs/refactor/05_DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md` | **Completed** |
| 11 | Final change manifest | `docs/refactor/06_FINAL_CHANGE_MANIFEST.md` | **Completed** |

---

## 3. Deferred & Rejected Enhancements (With Rationale)

| Item | Decision | Rationale |
| :--- | :--- | :--- |
| **Cloudflare Edge Response Headers (`frame-ancestors 'none'`, HSTS)** (`S-06`) | **Deferred to Zone Ops** | Static GitHub Pages cannot emit custom HTTP response headers; exact Cloudflare Transform Rule values are documented in `05_DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md`. |
| **`ASV2` Keyring Slug-Obfuscation Format** (`S-04`) | **Deferred to Next Vault Rotation** | Migrating `keyring.json` from `ASV1` to `ASV2` requires re-issuing or re-wrapping active NDA tokens; current slug list matches already-public vertical names on `index.html`, so zero confidential information leaks today. |
| **Client-Side Runtime Rendering of All 14 Homepage Vertical Cards from `catalog.json`** | **Rejected** | Replacing static HTML cards with JS-only DOM rendering would degrade no-JS crawlability, SEO, First Contentful Paint, and static CI integrity checks. Instead, `data/catalog.json` drives portal generation (`generate_vertical_pages.py`) and is validated against `index.html` in `verify_site.py`. |
| **Third-Party Framework / CSS Utility Bundler / Charting Library** | **Rejected** | Violates zero-dependency runtime efficiency, adds build fragility, and risks exceeding the `<= 110 KB` landing core fast-load budget. Pure semantic HTML/CSS + vanilla ES6 + `no_std` Rust WASM achieves `80 ms` FCP with `0` third-party requests. |
| **Live Server-Side Token Broker Activation** | **Deferred (Optional Hook Preserved)** | `js/config.js` (`ndaAuthEndpoint`) and `generate_vertical_pages.py --broker-origin` preserve turnkey support whenever design-partner volume warrants server-enforced token expiry and audit logging. |
