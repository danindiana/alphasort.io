# alphasort (`www.alphasort.com`)

Institutional, privacy-first deep-technology evaluation platform for **alphasort** — organizing fourteen mission-critical infrastructure verticals into four coherent product families with a public Verification Center, machine-readable claim-provenance registry, non-proprietary Rust WebAssembly coordination sandbox, and client-side AES-256-GCM NDA portals. Zero third-party scripts, zero analytics, strict CSP.

## Site Architecture & Key Routes

| Route | Purpose | Indexing / Access |
| :--- | :--- | :--- |
| `/` (`index.html`) | Institutional overview, public 3-layer Platform Architecture (`#platform`), 4 Product Families / 14 Verticals (`#verticals`), non-proprietary synthetic Rust WASM Sandbox (`#sandbox`), transparent Power & Thermal Scenario Calculator (`#efficiency`), and Shadow-Mode Briefing intake (`#briefing`) | Public (`index, follow`) |
| `/verification/` (`verification/index.html`) | Public Verification Center classifying every quantitative claim across 5 evidence tiers (`Measured Bench`, `Simulation`, `Mathematical Guarantee`, `Modeled Estimate`, `Engineering Target`) plus honest client-side NDA Vault threat-model boundaries | Public (`index, follow`) |
| `/data/catalog.json` | Machine-readable single source of truth for all 4 product families, 14 verticals, maturity classifications, safety interlocks, evaluation tracks, and linked claim IDs | Public JSON |
| `/data/verification-registry.json` | Machine-readable claim-provenance registry (`CLM-001`..`CLM-014`) with explicit pre-commercial disclosure | Public JSON |
| `/verticals/<slug>/` (14 portals) | Non-confidential Pre-NDA Technical Overview (Problem, Solution, Integration, Safety Interlock, Evaluation, Claim IDs) followed by client-side AES-256-GCM encrypted Rust WASM vertical walkthrough | `noindex, nofollow` (Vault NDA-gated) |
| `/verticals/`, `/protocol/`, `/gateway/`, `/harness/`, `/mcp-docs/`, `/wiki/` | Executive Portfolio Data Room, architecture showcases, protocol/firmware MCP docs & interactive 106-article Encrypted Knowledge Graph Wiki sealed in isolated AES-256-GCM vaults | `noindex, nofollow` (Vault NDA-gated) |

## Performance, Privacy & Security Architecture

* **Zero Dependencies & Fast-Load Budget:** Pure HTML5 + CSS3 + vanilla ES6 (`js/ui-core.js`, `js/app.js`, `js/sandbox-app.js`, `js/verification-app.js`) + two tiny `no_std` Rust WebAssembly modules:
  * `assets/wasm/field.wasm` (`6.6 KB` raw) — ambient mouse-reactive neuromorphic background field.
  * `assets/wasm/sandbox.wasm` (`4.1 KB` raw) — non-proprietary synthetic workload sandbox comparing arrival-order async queues against bounded-window event-driven coordination.
* **Landing Core Payload:** `106.5 KB` raw (`28.5 KB` gzipped), strictly under the `<= 110 KB` CI fast-load gate (`0` third-party network requests across all routes).
* **Zero-Plaintext Client-Side AES-256-GCM NDA Vaults (`js/nda-vault.js`):**
  * All 20 proprietary vaults (`assets/vault/*.vault`, including `/wiki/` and `/mcp-docs/`) use per-vault 256-bit AES-256-GCM ciphertext with AAD binding and `PBKDF2-SHA256` (310,000 rounds) key wrapping.
  * Explicit threat-model boundaries (static-mode client-clock expiry, slot removal + key rotation for revocation, browser GC limits on memory scrubbing, optional HTTPS broker for server-enforced expiry) are disclosed transparently in `/verification/` and [`docs/refactor/03_SECURITY_REVIEW_AND_THREAT_MODEL.md`](docs/refactor/03_SECURITY_REVIEW_AND_THREAT_MODEL.md).
* **Strict CSP, Cloudflare Edge Hardening & OPSEC CI Guard:** `default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, zero inline styles/scripts/handlers, Cloudflare edge `HSTS`/`XFO: DENY`/`nosniff`/`Referrer-Policy: no-referrer`/`frame-ancestors 'none'` + `X-Robots-Tag: noindex`/`Cache-Control: no-store` on NDA portals, and `robots.txt` disallowing `/verticals/`, `/protocol/`, `/gateway/`, `/harness/`, `/mcp-docs/`, `/wiki/`, `/docs/`, `/scripts/`, and `/assets/vault/`.

## Rebuilding Public WebAssembly Engines

```bash
rustc --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=z -C lto=yes -C panic=abort -C strip=symbols wasm/field.rs -o assets/wasm/field.wasm
rustc --test wasm/sandbox.rs -o /tmp/test_sandbox && /tmp/test_sandbox && rm -f /tmp/test_sandbox
rustc --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=z -C lto=yes -C panic=abort -C strip=symbols wasm/sandbox.rs -o assets/wasm/sandbox.wasm
```

## Verification & Refactor Documentation

```bash
python3 scripts/verify_site.py
python3 scripts/e2e_browser_check.py
```

Full institutional refactor documentation (audit, implementation plan, independent security review, before/after performance & accessibility reports, deployment/rollback runbook, and final change manifest) lives under [`docs/refactor/`](docs/refactor/06_FINAL_CHANGE_MANIFEST.md).
