# AlphaSort — Pre-Refactor Technical Audit (`4a05a81`)

**Date:** December 24, 2026  
**Baseline Commit:** `4a05a81` (`master` on `danindiana/alphasort.io` → `https://www.alphasort.com/`)  
**Audit Scope:** Full repository inventory, route architecture, payload & browser performance baselines, accessibility/CSP verification, content architecture gaps, and cryptographic boundary review.

---

## 1. Repository & Route Inventory (Baseline)

- **Static HTML Pages (`20` total):**
  - `/` (`index.html`, `41,984 B` raw / `10,198 B` gzip) — Public landing page (14 vertical teasers, role lens, search, outcome preview, briefing intake)
  - `/404.html` — Custom 404 fallback
  - `/verticals/` (`verticals/index.html`) — Executive NDA Data Room (locked until NDA token)
  - `/verticals/<slug>/` (`14` stable vertical portals) — Locked NDA WebAssembly portals (`zeroghost`, `vetowall`, `clearcausal`, `voltmesh`, `neuropulse`, `sparseflux`, `kineticveto`, `flowdeconflict`, `gridguard`, `slicecancel`, `causalfabric`, `agentguard`, `tensorlink`, `quantumwire`)
  - `/protocol/`, `/gateway/`, `/harness/` (`3` dedicated behind-the-NDA showcase portals, `noindex, nofollow`, disallowed in `robots.txt`)
- **Public Assets & Dependencies:**
  - **Zero third-party scripts, zero CDNs, zero cookies, zero analytics.**
  - Self-hosted fonts (`Space Grotesk` + `JetBrains Mono` `.woff2`), local SVG brand marks, and 1 public Rust WebAssembly field engine (`assets/wasm/field.wasm`, `6,806 B` raw / `3,495 B` gzip).
  - `18` AES-256-GCM encrypted `ASV1` `.vault` bundles (`assets/vault/*.vault`, entropy `7.982–8.000 bits/B`) + `assets/vault/keyring.json`.

---

## 2. Measured Baseline Performance & Accessibility (Headless Chromium)

Captured via Playwright Chromium (`1280×840` desktop & `390×844` mobile) against clean loopback HTTP server (`docs/refactor/baseline_metrics.json`):

| Route | Viewport | Requests | 3rd-Party | Console/CSP Errors | FCP | Load | Encoded Bytes | Horizontal Overflow | Missing `alt` / Unnamed Buttons |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (`home-desktop`) | `1280×840` | `9` | `0` | `0` | `148 ms` | `81 ms` | `162,348 B` | `0 px` | `0` / `0` |
| `/` (`home-mobile`) | `390×844` | `9` | `0` | `0` | `36 ms` | `30 ms` | `162,348 B` | `0 px` | `0` / `0` |
| `/verticals/zeroghost/` | `1280×840` | `11` | `0` | `0` | `52 ms` | `27 ms` | `277,590 B` | `0 px` | `0` / `0` |
| `/verticals/` | `1280×840` | `10` | `0` | `0` | `44 ms` | `19 ms` | `154,908 B` | `0 px` | `0` / `0` |

- **Landing Core Render Payload (7 files):** `108,628 B` (`106.1 KB` raw / `27.9 KB` gzipped) vs `110,000 B` budget (`1,372 B` margin).
- **Baseline Screenshots Captured:** `docs/refactor/screenshots/before/{home-desktop,home-above-fold,home-mobile,vertical-zeroghost-locked,dataroom-locked}.png`.

---

## 3. Structural & Institutional Content Gaps Identified

1. **No Single Source of Truth for Public Catalog & Claims:** Vertical names, descriptions, maturity levels, and quantitative summaries are hand-duplicated across `index.html`, `generate_vertical_pages.py`, and JS maps.
2. **No Public Platform Architecture Explanation:** Technical buyers lack a clear non-proprietary diagram showing how one shared deterministic coordination core maps onto 4 product families, 14 verticals, and customer-certified physical safety interlocks.
3. **Flat 14-Card Portfolio Without Product-Family Hierarchy:** Fourteen equal cards make institutional portfolio strategy harder to scan; grouping into 4 coherent Product Families (while preserving all 14 verticals and stable `/verticals/<slug>/` URLs) dramatically improves comprehension.
4. **Thin Pre-NDA Public Briefs on Individual Vertical Pages:** Before entering an NDA token, `/verticals/<slug>/` currently displays only a 2-sentence teaser and the token gate. Enterprise evaluators need non-confidential problem, solution, integration boundary, shadow-mode evaluation, and maturity context *before* signing an NDA.
5. **No Public Verification Center or Machine-Readable Provenance Registry:** Quantitative figures (`44%–93%`, `Sub-ms`, `Zero`) lack a public machine-readable registry (`data/verification-registry.json`) distinguishing `MEASURED_BENCH`, `SIMULATION`, `MATHEMATICAL_GUARANTEE`, `MODELED_ESTIMATE`, and `ENGINEERING_TARGET`.
6. **Limited Public Calculator Transparency:** The current Section 03 site-scale preview uses fixed multiplier ranges without user-adjustable PUE, electricity rate, workload profile, visible methodology equations, or scenario export.
7. **No Non-Proprietary Public WebAssembly Sandbox:** Visitors without an NDA token see only the decorative ambient neural field; adding a non-proprietary synthetic Rust WebAssembly coordination sandbox proves engineering rigor publicly without disclosing protected algorithms.
8. **Overstated Cryptographic Terminology in UI Copy:** Locked NDA portals describe static client-side decryption as "Zero-Knowledge" and claim full "in-memory scrubbing"; our independent security audit (see `03_SECURITY_REVIEW_AND_THREAT_MODEL.md`) recommends precise threat-model wording.
9. **Duplicated Frontend Utilities:** Theme toggle, localStorage preference loading, DOM helpers (`el`, `clear`), and clipboard/file-export logic are repeated across `app.js`, `vertical-app.js`, `portfolio-app.js`, and `protocol-app.js`.
