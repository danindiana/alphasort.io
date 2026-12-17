/**
 * ZEMIZDAT Storefront — Stripe Checkout Integration Adapter (v0.8.2)
 *
 * Current mode: "staged" (no live payment captured yet; generates an honest
 * Pre-EVT Batch 0 hardware reservation manifest strictly inside your browser).
 *
 * HOW TO GO LIVE WITH STRIPE (2 options — Option B strongly recommended):
 *
 * Option B (Recommended) — Server-Side Stripe Checkout Session (Cloudflare Worker / Fly / Vercel):
 *   1. Deploy POST /create-checkout-session that accepts ONLY `{ items: [{ sku, finish, qty }], region, email }`.
 *   2. The server MUST look up authoritative Stripe Price IDs from `sku` and validate `qty` as
 *      integer 1..10 — NEVER trust client-supplied prices or totals.
 *   3. Set `mode: "checkout_session"` and set `checkoutEndpoint` (and update CSP `connect-src`).
 *
 * Option A — Zero-Backend Stripe Payment Links (single-SKU carts only):
 *   1. Create Stripe Payment Links per SKU in your Stripe Dashboard.
 *   2. Set `mode: "payment_links"` and paste each URL in `paymentLinks`.
 *   3. Note: Stripe Payment Links only handle single-SKU checkouts; multi-item carts
 *      require Option B (`checkout_session`) or dedicated bundle Payment Links.
 */
window.ZEMIZDAT_STRIPE = {
  mode: "staged", // "staged" | "payment_links" | "checkout_session"

  // Option A: Stripe Payment Link URLs (single-SKU carts only; no secret keys here)
  paymentLinks: {
    "zb2-node": "",
    "zb2-duo": "",
    "zb2-field-kit": "",
    "zbes4-unit": "",
    "zbes4-auditor": "",
  },

  // Option B: Serverless Checkout Session endpoint returning { "url": "https://checkout.stripe.com/..." }
  checkoutEndpoint: "",

  /**
   * Dispatch checkout according to configured mode.
   * Returns { handled: boolean, mode: string, message?: string }
   */
  async startCheckout(orderPayload) {
    if (this.mode === "checkout_session" && this.checkoutEndpoint) {
      // Send only authoritative SKU identifiers, finishes, and integer quantities (never client prices)
      const serverBody = {
        batch: orderPayload.batch,
        release_spec: orderPayload.release_spec,
        region: orderPayload.region,
        email: orderPayload.email === "(not provided)" ? "" : orderPayload.email,
        items: orderPayload.items.map(({ sku, finish, qty }) => ({ sku, finish, qty })),
      };
      const res = await fetch(this.checkoutEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(serverBody),
      });
      if (!res.ok) throw new Error(`Checkout endpoint returned HTTP ${res.status}`);
      const data = await res.json();
      if (data && typeof data.url === "string" && data.url.startsWith("https://checkout.stripe.com/")) {
        window.location.href = data.url;
        return { handled: true, mode: this.mode };
      }
      throw new Error("Checkout endpoint response missing valid Stripe redirect url");
    }

    if (this.mode === "payment_links") {
      if (orderPayload.items.length !== 1) {
        throw new Error("Multi-item carts require server-side Stripe Checkout Sessions (Option B); keep 1 SKU in bag for Payment Links.");
      }
      const only = orderPayload.items[0];
      const link = this.paymentLinks[only.sku];
      if (link) {
        const url = new URL(link);
        if (orderPayload.email && orderPayload.email !== "(not provided)") {
          url.searchParams.set("prefilled_email", orderPayload.email);
        }
        window.location.href = url.toString();
        return { handled: true, mode: this.mode };
      }
    }

    return {
      handled: false,
      mode: "staged",
      message: "Stripe Checkout is staged for activation. Reservation manifest generated locally.",
    };
  },
};
