# ZEMIZDAT Storefront (`www.alphasort.com`)

Static GitHub Pages product storefront for the **ZEMIZDAT ZB-2** pocket broadcast node and **ZB-ES-4** Enhanced Security flagship ([`danindiana/zemizdat`](https://github.com/danindiana/zemizdat)).

## Architecture
* Pure static HTML5 + CSS3 + vanilla ES6 JS (zero frameworks, zero analytics, zero tracking cookies, self-hosted variable WOFF2 fonts, strict CSP with zero third-party network calls).
* Preserves `CNAME` (`www.alphasort.com`) and `keybase.txt` domain verification.
* Includes `.nojekyll` for direct GitHub Pages serving from `master` branch root (`/`).

## Wiring Live Stripe Checkout (60-second switch)

Edit [`js/stripe-config.js`](js/stripe-config.js):

1. **Option B (Recommended) — Multi-Item Server-Side Stripe Checkout Sessions:**
   Deploy a minimal serverless function (`POST /create-checkout-session`) that validates SKU IDs and integer quantities (`1..10`) strictly server-side (never trusting client prices) and returns `{ "url": "https://checkout.stripe.com/..." }`. Set `mode: "checkout_session"`, set `checkoutEndpoint`, and allow that endpoint origin in the `<meta http-equiv="Content-Security-Policy">` `connect-src` directive in `index.html`.
2. **Option A — Zero-Backend Stripe Payment Links (single-SKU, qty = 1 carts only):**
   Create `https://buy.stripe.com/...` Payment Links for `zb2-node`, `zb2-duo`, `zb2-field-kit`, `zbes4-unit`, `zbes4-auditor` (and optional `addon-microsd` / `addon-blocker`), then set:
   ```js
   window.ZEMIZDAT_STRIPE.mode = "payment_links";
   window.ZEMIZDAT_STRIPE.paymentLinks = Object.assign(Object.create(null), {
     "zb2-node": "https://buy.stripe.com/...",
     "zb2-duo": "https://buy.stripe.com/...",
     "zb2-field-kit": "https://buy.stripe.com/...",
     "zbes4-unit": "https://buy.stripe.com/...",
     "zbes4-auditor": "https://buy.stripe.com/...",
   });
   ```
