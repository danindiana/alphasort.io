# AlphaSort — Deployment, Cache-Busting & Rollback Runbook

**Target:** `www.alphasort.com` (GitHub Pages via `danindiana/alphasort.io`, `master` branch, proxied behind Cloudflare)  
**Asset Release Tag:** `?v=3.4.0`

---

## 1. Prerequisites

- Python `3.11+`
- Node.js (for `node --check` JS syntax verification inside `scripts/verify_site.py`)
- Rust toolchain with `wasm32-unknown-unknown` target (only required when rebuilding `wasm/field.rs` or `wasm/sandbox.rs`)
- Playwright + Chromium (installed automatically in GitHub Actions `site-check` workflow, or locally in a virtualenv)

---

## 2. Reproducible Build Steps

### 2.1 Rebuild Public WebAssembly Modules (When Rust Source Changes)

```bash
# Public ambient field engine (<= 12 KB raw)
rustc --target wasm32-unknown-unknown --crate-type cdylib \
  -C opt-level=z -C lto=yes -C panic=abort -C strip=symbols \
  wasm/field.rs -o assets/wasm/field.wasm

# Public non-proprietary synthetic coordination sandbox (<= 12 KB raw)
rustc --test wasm/sandbox.rs -o /tmp/test_sandbox && /tmp/test_sandbox && rm -f /tmp/test_sandbox
rustc --target wasm32-unknown-unknown --crate-type cdylib \
  -C opt-level=z -C lto=yes -C panic=abort -C strip=symbols \
  wasm/sandbox.rs -o assets/wasm/sandbox.wasm
```

### 2.2 Regenerate All 14 Vertical Portals from Single Source of Truth (`data/catalog.json`)

From the private paired tooling workspace (after editing `alphasort.io/data/catalog.json` or `generate_vertical_pages.py`):

```bash
python3 <PRIVATE_VAULT_TOOLING>/tools/generate_vertical_pages.py
```

If an HTTPS Cloudflare Worker NDA token broker is enabled, pass `--broker-origin https://api.alphasort.com` so the CSP `connect-src` directive is updated consistently across all 14 vertical portals.

### 2.3 Cache-Busting Rule

Cloudflare serves static CSS/JS/WASM with a 4-hour browser/edge cache TTL (`max-age=14400`). Whenever any shared stylesheet, script, or WASM binary changes:
1. Bump the query string (`?v=X.Y.Z`) across `index.html`, `404.html`, `verification/index.html`, `verticals/index.html`, `protocol/index.html`, `gateway/index.html`, `harness/index.html`, `generate_vertical_pages.py`, `js/app.js`, and `js/sandbox-app.js`.
2. Regenerate all 14 vertical portals with `generate_vertical_pages.py`.

---

## 3. Pre-Deployment Verification Gates (Mandatory)

Run all three gates before pushing to `origin/master`:

```bash
# 1. Static CSP, OPSEC, WASM, Registry cross-reference & 110 KB budget verifier
python3 scripts/verify_site.py

# 2. Headless Chromium functional, privacy (0 3rd-party), and responsive E2E
python3 scripts/e2e_browser_check.py

# 3. Private vault cryptographic & DOM parity verification (from private tooling repo)
python3 <PRIVATE_VAULT_TOOLING>/tools/nda_vault.py verify
python3 <PRIVATE_VAULT_TOOLING>/tools/audit_unlocked_dom.py
```

---

## 4. Deployment Procedure

```bash
git status -sb
git add -A
git commit -m "Refactor: institutional platform architecture, Verification Center, synthetic WASM sandbox, and expanded vertical portals (v3.4.0)"
git push origin master
```

After pushing:
1. Monitor GitHub Actions workflow **`Site Integrity & Browser E2E` (`site-check`)** and **`pages-build-deployment`** until both report `success`.
2. Smoke-test live endpoints:
   - `https://www.alphasort.com/`
   - `https://www.alphasort.com/verification/`
   - `https://www.alphasort.com/data/catalog.json`
   - `https://www.alphasort.com/data/verification-registry.json`
   - `https://www.alphasort.com/verticals/zeroghost/`
   - `https://www.alphasort.com/verticals/`

---

## 5. Recommended Edge HTTP Security Headers (Cloudflare Transform Rules)

HTML `<meta http-equiv="Content-Security-Policy">` cannot enforce `frame-ancestors` or HSTS. Configure the following response headers at the Cloudflare zone (`alphasort.com`) via **Rules -> Transform Rules -> Modify Response Header**:

| Header | Recommended Value |
| :--- | :--- |
| `Content-Security-Policy` | `frame-ancestors 'none'` *(or full policy matching page meta CSP + `frame-ancestors 'none'`)* |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), interest-cohort=()` |

---

## 6. Emergency Rollback Procedure

All deployments are pure static commits on `master`, enabling instant deterministic rollback without database migrations or build pipelines.

### Option A — Non-Destructive Revert (Recommended)

```bash
# Identify the refactor commit hash
git log -n 5 --oneline

# Create a clean revert commit back to pre-refactor baseline (4a05a81)
git revert --no-edit <refactor-commit-sha>
python3 scripts/verify_site.py
git push origin master
```

### Option B — Immediate Pin to Pre-Refactor Baseline (`4a05a81`)

If multiple commits were pushed and an immediate clean restore is required:

```bash
git checkout -b rollback-check 4a05a81
python3 scripts/verify_site.py
git checkout master
git revert --no-commit 4a05a81..HEAD
git commit -m "Rollback: restore pre-refactor baseline 4a05a81"
git push origin master
```

Following rollback, purge the Cloudflare cache (`Caching -> Configuration -> Purge Everything`) if immediate global propagation before the 4-hour TTL is required.
