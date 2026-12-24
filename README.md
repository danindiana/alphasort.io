# alphasort (`www.alphasort.com`)

Minimalist, fast-loading static corporate stealth site for **alphasort** — presenting fourteen mission-critical infrastructure verticals, NDA-gated WebAssembly vertical walkthroughs, and private NDA briefing intake with zero third-party network calls.

## Architecture & Performance
* Pure static HTML5 + CSS3 + vanilla ES6 JS + a **`6.6 KB` (`3.1 KB` gzipped) `no_std` Rust WebAssembly (`assets/wasm/field.wasm`)** mouse-reactive electric-neuromorphic background field (zero frameworks, zero analytics, zero tracking cookies, self-hosted variable WOFF2 fonts, pure-vector SVG brand mark).
* **Fourteen NDA-Gated WebAssembly Vertical Pages (`verticals/<slug>/index.html`)**: Each of the fourteen verticals (`zeroghost`, `vetowall`, `clearcausal`, `voltmesh`, `neuropulse`, `sparseflux`, `kineticveto`, `flowdeconflict`, `gridguard`, `slicecancel`, `causalfabric`, `agentguard`, `tensorlink`, `quantumwire`) ships as an **ASV1 AES-256-GCM** encrypted binary vault (`assets/vault/<slug>.vault`) containing its compiled Rust WebAssembly interactive simulator and confidential briefing payload.
  * **Zero Plaintext on Wire or Disk**: Without a valid, in-scope, unexpired mutual NDA token (`AS-NDA-XXXX-...`), neither the proprietary WebAssembly module nor architectural details can be decrypted.
  * **Zero-Backend Web Crypto Decryption (`js/nda-vault.js`)**: Derives AES-256 keys in-browser via `PBKDF2-SHA256` (310,000 rounds), verifies NDA scope & expiration, unwraps per-vertical keys from `assets/vault/keyring.json`, decrypts the vault in memory, instantiates WebAssembly directly from decrypted bytes, and zeroes buffers on session lock.
  * **Optional Live Token Broker**: Set `ndaAuthEndpoint` in [`js/config.js`](js/config.js) to connect an HTTPS Cloudflare Worker / token API for instant server-side revocation and access logging.
* Strict Content-Security-Policy (`default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, zero inline scripts/styles/handlers).
* Preserves `CNAME` (`www.alphasort.com`), `.nojekyll`, `robots.txt` (disallowing `/verticals/` and `/assets/vault/`), and `keybase.txt` for direct GitHub Pages deployment.

## Rebuilding the Public WebAssembly Field Engine
```bash
rustc --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=z -C lto=yes -C panic=abort -C strip=symbols wasm/field.rs -o assets/wasm/field.wasm
```

## Enabling Serverless Briefing Form or Live NDA Broker (Optional)
Out of the box, the Request Private Briefing form prepares a pre-addressed `mailto:` draft (`hello@alphasort.com` / `founders@alphasort.com`), and NDA vertical vaults decrypt statically in-browser via Web Crypto API.

To connect a Formspree, Cloudflare Worker, or custom HTTPS endpoint:
1. Set `formEndpoint` and/or `ndaAuthEndpoint` in [`js/config.js`](js/config.js) to your HTTPS endpoint URL(s).
2. Add the endpoint origin(s) to the `connect-src` directive in [`index.html`](index.html) and `verticals/*/index.html`.

## Verification
```bash
python3 scripts/verify_site.py
```
