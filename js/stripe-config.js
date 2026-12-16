/**
 * ZEMIZDAT Storefront — Stripe Checkout Integration Adapter
 *
 * Current mode: "staged" (no live payment captured yet; generates an honest
 * Batch 0 hardware reservation manifest).
 *
 * HOW TO GO LIVE WITH STRIPE (2 options):
 *
 * Option A — Zero-Backend Stripe Payment Links (fastest for GitHub Pages):
 *   1. Create Payment Links in your Stripe Dashboard for each SKU.
 *   2. Set `mode: "payment_links"` and paste each URL in `paymentLinks`.
 *
 * Option B — Custom Multi-Item Stripe Checkout Session (Cloudflare Worker / Vercel / Fly):
 *   1. Deploy a tiny endpoint POST /create-checkout-session returning `{ url }`.
 *   2. Set `mode: "checkout_session"` and set `checkoutEndpoint`.
 */
window.ZEMIZDAT_STRIPE = {
  mode: "staged", // "staged" | "payment_links" | "checkout_session"

  // Option A: Stripe Payment Link URLs (safe to publish; no secret keys here)
  paymentLinks: {
    "zb2-node": "",
    "zb2-duo": "",
    "zb2-field-kit": "",
  },

  // Option B: Serverless Checkout Session endpoint returning { "url": "https://checkout.stripe.com/..." }
  checkoutEndpoint: "",

  /**
   * Dispatch checkout according to configured mode.
   * Returns { handled: boolean, mode: string, message?: string }
   */
  async startCheckout(orderPayload) {
    if (this.mode === "checkout_session" && this.checkoutEndpoint) {
      const res = await fetch(this.checkoutEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      });
      if (!res.ok) throw new Error(`Checkout endpoint returned HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.url) {
        window.location.href = data.url;
        return { handled: true, mode: this.mode };
      }
      throw new Error("Checkout endpoint response missing redirect url");
    }

    if (this.mode === "payment_links" && orderPayload.items.length === 1) {
      const link = this.paymentLinks[orderPayload.items[0].id];
      if (link) {
        const url = new URL(link);
        if (orderPayload.email) url.searchParams.set("prefilled_email", orderPayload.email);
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
