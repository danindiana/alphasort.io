# AlphaSort — Independent Security Review & NDA Vault Threat Model

**Scope:** Independent assessment of `js/nda-vault.js`, `assets/vault/keyring.json`, `assets/vault/*.vault` (`ASV1`), HTTP/CSP posture, and public disclosure boundaries across `alphasort.io`.

---

## 1. Cryptographic Design Summary (Verified)

- **Vault Cipher:** AES-256-GCM authenticated encryption (`ASV1` binary envelope: `4B` magic + `4B` version + `12B` random IV + ciphertext + `16B` GCM tag), bound via Additional Authenticated Data (`AAD = "ASV1:<slug>"`) preventing cross-vault ciphertext swapping.
- **Key Derivation & Wrapping:** High-entropy 24-character Crockford Base32 tokens (`120 bits` of uniform random entropy) stretched via `PBKDF2-SHA256` (`310,000` iterations, per-slot 128-bit salt) to derive a non-extractable Web Crypto `KEK`, which unwraps per-vault `256-bit` content keys (`CEK`) bound by `AAD = "AS-KEY-V1:<slot_id>:<slug>"`.
- **URL & Referrer Hygiene:** Fragment tokens (`#token=...`) are stripped immediately via `history.replaceState` before network calls, paired with `<meta name="referrer" content="no-referrer">` and `sessionStorage` tab scoping.

---

## 2. Independent Threat-Model Findings & Required Copy/Control Corrections

| ID | Severity | Finding | Honest Threat Model & Remediation Applied |
| :--- | :---: | :--- | :--- |
| **S-01** | **Medium** | **Terminology Precision ("Zero-Knowledge" vs. Client-Side Encryption):** Static vault portals previously described the gate as a "Zero-Knowledge Cryptographic Vault." Client-side PBKDF2 + AES-256-GCM decryption is *zero-plaintext static ciphertext encryption*, not a Zero-Knowledge Proof (ZKP). | **Remediated in refactor:** Updated all NDA gate copy and Verification Center security disclosures to use accurate terminology: *"Zero-Plaintext Client-Side AES-256-GCM Vault."* |
| **S-02** | **Medium** | **Client-Side Expiration Enforcement in Static Mode:** In static GitHub Pages mode, `Date.now() > Date.parse(meta.expires_at)` is evaluated inside the browser. A holder of a previously valid token and locally cached `keyring.json` + `.vault` could manipulate local clock or JS execution until the slot is revoked and vault CEKs rotated. | **Remediated in docs & copy:** Explicitly documented that static mode protects confidentiality at rest against unauthorized visitors/crawlers, while hard revocation requires removing the slot + rotating CEKs (`revoke --rotate`) and hard server-enforced expiration requires enabling the optional HTTPS broker (`window.ALPHASORT_CONFIG.ndaAuthEndpoint`). |
| **S-03** | **Low** | **Browser Memory Scrubbing Boundaries:** Zeroing temporary `ArrayBuffer` views (`plainBuf.fill(0)`) clears raw byte buffers, but parsed JS objects/strings and instantiated WebAssembly linear memory remain subject to browser GC and DevTools inspection by an authorized user. | **Remediated in copy:** Replaced overstated RAM-scrubbing promises with accurate phrasing: *"Temporary decryption buffers are cleared after instantiation and session tokens are purged on lock; authorized access remains governed by mutual NDA legal obligations and per-grant watermarking."* |
| **S-04** | **Low** | **Keyring Scope-Key Visibility (`keyring.json`):** Public `keyring.json` stores opaque `slot_id` hashes and encrypted metadata, but uses plaintext vault slugs (`zeroghost`, `portfolio`, etc.) as JSON keys under `slot.keys`. While zero licensee names, tokens, or proprietary payloads leak, an observer can count active slots and see which vault slugs each opaque slot maps to. | **Documented & Tracked:** Logged as a clean `ASV2` future hardening item (`keyed_digest(slot_id, slug)` key indexing). Zero impact on ciphertext confidentiality (`120-bit` token entropy + `256-bit` CEKs). |
| **S-05** | **Info** | **Unsalted `slot_id` Requires Uniform Random Tokens:** `slot_id = digest256("AS-SLOT-V1:" + token)[:16]` is offline-brute-force resistant **strictly** because issued tokens carry `120 bits` of random entropy (`2^120` keyspace). Custom low-entropy `--token` values must never be used in production. | **Documented & Enforced:** CLI generates 120-bit CSPRNG tokens by default; documented strict prohibition on human-chosen tokens in production runbook. |
| **S-06** | **Info** | **HTTP Security Headers Outside `<meta>` CSP:** `<meta http-equiv="Content-Security-Policy">` enforces `default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, `style-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, but `frame-ancestors 'none'` and `Strict-Transport-Security` require edge HTTP response headers (Cloudflare Transform Rules). | **Documented in Runbook:** Added exact recommended Cloudflare edge header configuration in `05_DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md`. |

---

## 3. Privacy & Static Integrity Verification

- **Zero Third-Party Network Calls:** Verified `0` external requests across all routes in headless Chromium.
- **Zero Tracking Cookies / Fingerprinting:** Only `localStorage` (`alphasort_field_prefs_v1` for dark/light theme & ambient field sliders) and `sessionStorage` (active NDA token, cleared on Lock or tab close).
- **Zero Plaintext Leakage:** Automated hash-based OPSEC scanner (`verify_site.py`) + ciphertext Shannon entropy gate (`> 7.85 bits/B`) + WASM magic-header leakage check run on every commit and CI job.
