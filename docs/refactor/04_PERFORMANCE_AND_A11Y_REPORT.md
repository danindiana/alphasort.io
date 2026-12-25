# AlphaSort — Performance, Accessibility & Functional Verification Report

**Date:** 2026-12-24  
**Baseline Commit:** `4a05a81` (`docs/refactor/baseline_metrics.json`)  
**Post-Refactor Measurements:** `docs/refactor/after_metrics.json`  
**Test Harness:** Headless Chromium via Playwright against local loopback HTTP server (`127.0.0.1`) + static integrity/OPSEC verifier (`scripts/verify_site.py`).

---

## 1. Before vs. After Performance Comparison

### 1.1 Landing Core Payload Budget (`<= 110,000 B` CI Gate)

| Metric | Baseline (`4a05a81`) | Refactored (`v3.4.0`) | Delta | Budget / Status |
| :--- | ---: | ---: | ---: | :--- |
| **Core 7 Landing Assets (Raw)** (`index.html`, `fonts.css`, `styles.css`, `config.js`, `app.js`, `logo-mark.svg`, `field.wasm`) | `108,628 B` (`106.1 KB`) | `109,034 B` (`106.5 KB`) | `+406 B` (`+0.37%`) | `<= 110,000 B` (**PASS**) |
| **Core 7 Landing Assets (Gzip)** | `28,570 B` (`27.9 KB`) | `29,152 B` (`28.5 KB`) | `+582 B` | Ultra-light (**PASS**) |
| **All 10 Landing Assets (Raw)** (adds `ui-core.js`, `sandbox-app.js`, `sandbox.wasm`) | N/A | `136,064 B` (`132.9 KB`) | — | Modular deferred (**PASS**) |
| **All 10 Landing Assets (Gzip)** | N/A | `37,501 B` (`36.6 KB`) | — | Fast 1-RTT transfer (**PASS**) |
| **Public Synthetic WASM (`sandbox.wasm`)** | N/A | `4,165 B` (`4.1 KB`) | — | `<= 12,288 B` (**PASS**) |
| **Public Field WASM (`field.wasm`)** | `6,806 B` (`6.6 KB`) | `6,806 B` (`6.6 KB`) | `0 B` | `<= 12,288 B` (**PASS**) |

### 1.2 Real Headless Chromium Runtime Telemetry

| Route & Viewport | Metric | Baseline | Refactored | Delta / Verdict |
| :--- | :--- | ---: | ---: | :--- |
| **`/` Desktop** | First Contentful Paint (FCP) | `148 ms` | `80 ms` | `-68 ms` (**Faster**) |
| **`/` Desktop** | Window `load` Event | `81 ms` | `55 ms` | `-26 ms` (**Faster**) |
| **`/` Desktop** | HTTP Requests / 3rd-Party | `9 / 0` | `12 / 0` | `+3` deferred modules, **`0` 3rd-party** |
| **`/` Desktop** | Horizontal Overflow | `0 px` | `0 px` | **PASS** |
| **`/` Mobile (`390×844`)** | Window `load` / Overflow | `30 ms` / `0 px` | `40 ms` / `0 px` | **`0 px` overflow (PASS)** |
| **`/verification/` Desktop** *(New)* | FCP / Load / 3rd-Party / Overflow | N/A | `64 ms` / `25 ms` / `0` / `0 px` | **PASS** |
| **`/verticals/zeroghost/` Desktop** | FCP / Load / 3rd-Party / Overflow | `52 ms` / `27 ms` / `0` / `0 px` | `68 ms` / `25 ms` / `0` / `0 px` | Pre-NDA brief added; **PASS** |
| **`/verticals/` Data Room (Locked)** | FCP / Load / 3rd-Party / Overflow | `44 ms` / `19 ms` / `0` / `0 px` | `48 ms` / `19 ms` / `0` / `0 px` | **PASS** |

> Note: First-paint timings reflect warm local loopback Chromium runs (`127.0.0.1`) for apples-to-apples before/after comparison; production WAN TTFB depends on Cloudflare edge proximity.

---

## 2. Accessibility & Semantic HTML Audit

Verified automatically across all **21 HTML pages** (`index.html`, `404.html`, `verification/index.html`, `verticals/index.html`, `protocol/index.html`, `gateway/index.html`, `harness/index.html`, and all `14` `/verticals/<slug>/index.html` portals):

| Check | Result | Verification Source |
| :--- | :--- | :--- |
| Single `<h1>` & unbroken heading hierarchy (`h1` -> `h2` -> `h3`) | **21/21 PASS** | `scripts/verify_site.py` + Chromium DOM |
| Non-empty `alt` & explicit `width`/`height` on all `<img>` tags | **0 missing** | `scripts/verify_site.py` + Chromium DOM |
| Skip-to-main link (`a.skip-link` -> `#main`) on primary routes | **PASS** | Chromium DOM audit |
| Semantic landmarks (`header`, `nav`, `main`, `footer`) | **PASS** | Chromium DOM audit |
| Zero duplicate `id` attributes; valid `aria-controls` / `aria-labelledby` / `for` | **21/21 PASS** | `scripts/verify_site.py` |
| Responsive mobile layout (`390×844`) without horizontal scroll | **`0 px` overflow** | Playwright E2E (`/`, `/verification/`) |
| `prefers-reduced-motion: reduce` respected on both WASM canvases | **PASS** | Static pause + manual step fallback |
| Keyboard navigation (`/`, `Escape`, visible `:focus-visible` ring) | **PASS** | `js/app.js` + `css/styles.css` |

---

## 3. Functional, Privacy & Security Regression Results

| Test Suite | Scope | Outcome |
| :--- | :--- | :--- |
| `scripts/verify_site.py` | 21 HTML pages, strict CSP (0 inline styles/scripts/handlers), OPSEC blocked-token hashes, `catalog.json` <-> `verification-registry.json` referential integrity, `field.wasm` + `sandbox.wasm` headers & budgets, 18 ASV1 vault entropy > `7.85 bits/B`, `S-01` terminology guard, `<= 110 KB` core payload | **PASS (0 errors)** |
| `rustc --test wasm/sandbox.rs` | Bounded-window coordination invariants (`bounded_races == 0`, `async_races >= 1`, NaN/Inf/OOB fuzz safety) | **PASS** |
| `nda_vault.py verify` | 18/18 ASV1 AES-256-GCM vaults verified; bogus token, expired token, scope escalation, portfolio isolation, ciphertext tamper, and AAD-swap attacks | **PASS (all attacks rejected)** |
| `audit_unlocked_dom.py` | 18/18 unlocked HTML <-> JS DOM ID parity, visual/chart assets, partner scope isolation | **PASS (0 missing IDs)** |
| `scripts/e2e_browser_check.py` (Authenticated Mode) | Landing `#bgCanvas` + `#sandboxCanvas` live WASM pixels, workload switch & conflict burst, dark/light theme toggle, role lens, 4 product families filter, search, upgraded Power & Thermal calculator, `/verification/` 14-claim render + `MEASURED_BENCH` filter, pre-NDA public overview on vertical portals, locked gate bogus-token rejection across 12 portals, full Web Crypto + WASM unlock of `/verticals/`, `/verticals/zeroghost/` (all 5 canvases), and `/protocol/` (red-team suite + tamper verify + lock/purge), plus **strict `0` third-party network requests** across every route | **PASS (`0` console errors, `0` page errors, `0` CSP/network errors, `0` 3rd-party requests)** |

---

## 4. Visual Regression Artifacts

Before-and-after full-page and viewport screenshots captured under headless Chromium are archived in:
- **Before (`4a05a81`):** `docs/refactor/screenshots/before/` (`home-desktop.png`, `home-above-fold.png`, `home-mobile.png`, `vertical-zeroghost-locked.png`, `dataroom-locked.png`)
- **After (`v3.4.0`):** `docs/refactor/screenshots/after/` (`home-desktop.png`, `home-above-fold.png`, `home-mobile.png`, `verification-desktop.png`, `vertical-zeroghost-pre-nda.png`, `dataroom-locked.png`)
