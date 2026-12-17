/**
 * ZEMIZDAT Storefront — Stripe Checkout Integration Adapter (v0.9.3)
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
 * Option A — Zero-Backend Stripe Payment Links (single-SKU, qty=1 carts only):
 *   1. Create Stripe Payment Links per SKU in your Stripe Dashboard.
 *   2. Set `mode: "payment_links"` and paste each `https://buy.stripe.com/...` URL in `paymentLinks`.
 *   3. Note: Stripe Payment Links only handle single-SKU qty=1 checkouts; multi-item or multi-qty
 *      carts require Option B (`checkout_session`) or dedicated bundle Payment Links.
 */
window.ZEMIZDAT_STRIPE = {
  mode: "staged", // "staged" | "payment_links" | "checkout_session"

  // Option A: Stripe Payment Link URLs (single-SKU carts only; no secret keys here)
  paymentLinks: Object.assign(Object.create(null), {
    "zb2-node": "",
    "zb2-duo": "",
    "zb2-field-kit": "",
    "zbes4-unit": "",
    "zbes4-auditor": "",
    "addon-microsd": "",
    "addon-blocker": "",
  }),

  // Option B: Serverless Checkout Session endpoint returning { "url": "https://checkout.stripe.com/..." }
  checkoutEndpoint: "",

  /**
   * Dispatch checkout according to configured mode.
   * Returns { handled: boolean, mode: string, message?: string }
   */
  async startCheckout(orderPayload) {
    if (this.mode === "checkout_session") {
      if (!this.checkoutEndpoint) {
        throw new Error("Stripe Checkout Sessions endpoint is not configured.");
      }
      const isRelative = this.checkoutEndpoint.startsWith("/") && !this.checkoutEndpoint.startsWith("//");
      if (!isRelative) {
        let ep;
        try {
          ep = new URL(this.checkoutEndpoint);
        } catch {
          throw new Error("Configured checkoutEndpoint URL is invalid.");
        }
        if (ep.protocol !== "https:") {
          throw new Error("Checkout endpoint must use HTTPS or a same-origin relative path.");
        }
      }
      // Send only authoritative SKU identifiers, finishes, and integer quantities (never client prices)
      const serverBody = {
        batch: orderPayload.batch,
        release_spec: orderPayload.release_spec,
        region: orderPayload.region,
        email: orderPayload.email === "(not provided)" ? "" : orderPayload.email,
        items: orderPayload.items.map(({ sku, finish, qty }) => ({ sku, finish, qty })),
      };
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
      let res;
      try {
        res = await fetch(this.checkoutEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(serverBody),
          signal: controller ? controller.signal : undefined,
        });
      } catch (err) {
        if (err && err.name === "AbortError") {
          throw new Error("Checkout server timed out after 15 s. Please retry.");
        }
        throw err;
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
      if (!res.ok) throw new Error(`Checkout endpoint returned HTTP ${res.status}`);
      const data = await res.json();
      if (data && typeof data.url === "string") {
        let target;
        try {
          target = new URL(data.url);
        } catch {
          throw new Error("Checkout endpoint returned malformed redirect URL");
        }
        if (target.protocol === "https:" && target.hostname === "checkout.stripe.com") {
          window.location.href = target.toString();
          return { handled: true, mode: this.mode };
        }
      }
      throw new Error("Checkout endpoint response missing valid Stripe redirect url");
    }

    if (this.mode === "payment_links") {
      if (!Array.isArray(orderPayload.items) || orderPayload.items.length !== 1) {
        throw new Error("Multi-item carts require server-side Stripe Checkout Sessions (Option B); keep 1 SKU in bag for Payment Links.");
      }
      const only = orderPayload.items[0];
      if (only.qty !== 1) {
        throw new Error("Quantities > 1 require server-side Stripe Checkout Sessions (Option B); set qty to 1 for Payment Links.");
      }
      const link = Object.prototype.hasOwnProperty.call(this.paymentLinks, only.sku)
        ? this.paymentLinks[only.sku]
        : "";
      if (!link) {
        throw new Error(`No Stripe Payment Link is configured for SKU "${only.sku}".`);
      }
      let url;
      try {
        url = new URL(link);
      } catch {
        throw new Error("Configured Stripe Payment Link URL is invalid.");
      }
      if (url.protocol !== "https:" || url.hostname !== "buy.stripe.com") {
        throw new Error("Payment Link must point to https://buy.stripe.com/");
      }
      if (only.finish && only.finish !== "Standard" && only.finish !== "Obsidian Matte PA12") {
        // Payment Links are per-SKU; pass non-default finish via client_reference_id (alphanumeric/hyphen) for fulfillment note
        const slug = only.finish.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
        if (slug) url.searchParams.set("client_reference_id", `${only.sku}-${slug}`);
      }
      if (orderPayload.email && orderPayload.email !== "(not provided)") {
        url.searchParams.set("prefilled_email", orderPayload.email);
      }
      window.location.href = url.toString();
      return { handled: true, mode: this.mode };
    }

    return {
      handled: false,
      mode: "staged",
      message: "Stripe Checkout is staged for activation. Reservation manifest generated locally.",
    };
  },
};
