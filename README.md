# ZEMIZDAT Storefront (`www.alphasort.com`)

Static GitHub Pages product storefront for the **ZEMIZDAT ZB-2** open-hardware pocket broadcast node ([`danindiana/zemizdat`](https://github.com/danindiana/zemizdat)).

## Architecture
* Pure static HTML5 + CSS3 + vanilla ES6 JS (zero frameworks, zero analytics, zero tracking cookies).
* Preserves `CNAME` (`www.alphasort.com`) and `keybase.txt` domain verification.
* Includes `.nojekyll` for direct GitHub Pages serving from `master` branch root (`/`).

## Wiring Live Stripe Checkout (60-second switch)

Edit [`js/stripe-config.js`](js/stripe-config.js):

1. **Option A — Zero-Backend Stripe Payment Links (simplest for GitHub Pages):**
   Create Stripe Payment Links for `zb2-node`, `zb2-duo`, and `zb2-field-kit`, then set:
   ```js
   window.ZEMIZDAT_STRIPE.mode = "payment_links";
   window.ZEMIZDAT_STRIPE.paymentLinks = {
     "zb2-node": "https://buy.stripe.com/...",
     "zb2-duo": "https://buy.stripe.com/...",
     "zb2-field-kit": "https://buy.stripe.com/...",
   };
   ```
2. **Option B — Multi-Item Stripe Checkout Sessions:**
   Deploy a minimal serverless function (`POST /create-checkout-session`) that validates SKU IDs server-side and returns `{ "url": session.url }`, then set `mode: "checkout_session"` and `checkoutEndpoint`.
