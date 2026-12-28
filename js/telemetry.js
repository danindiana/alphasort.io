/* alphasort — First-Party Zero-Cookie Traffic & NDA Portal Telemetry
 * Sends lightweight, non-blocking beacons strictly to window.ALPHASORT_CONFIG.liveAgentEndpoint/v1/t
 * (zero cookies, zero localStorage tracking, zero third-party scripts, never transmits raw NDA tokens).
 */
(() => {
  "use strict";

  const getEndpoint = () => {
    const cfg = window.ALPHASORT_CONFIG || {};
    const ep = String(cfg.liveAgentEndpoint || "").trim().replace(/\/+$/, "");
    return ep ? `${ep}/v1/t` : "";
  };

  const getUtm = () => {
    try {
      const qs = new URLSearchParams(window.location.search || "");
      return {
        utm_source: (qs.get("utm_source") || "").slice(0, 80),
        utm_medium: (qs.get("utm_medium") || "").slice(0, 80),
        utm_campaign: (qs.get("utm_campaign") || "").slice(0, 120),
      };
    } catch (_err) {
      return { utm_source: "", utm_medium: "", utm_campaign: "" };
    }
  };

  const getTz = () => {
    try {
      return (Intl.DateTimeFormat().resolvedOptions().timeZone || "").slice(0, 64);
    } catch (_err) {
      return "";
    }
  };

  const getPathWithHash = () => {
    const p = window.location.pathname || "/";
    const h = window.location.hash || "";
    return h && h.startsWith("#page=") ? `${p}${h}` : p;
  };

  const sendEvent = (eventType, extra = {}) => {
    const h = window.location.hostname || "";
    if (window.location.protocol === "file:" || h === "127.0.0.1" || h === "localhost") return;
    const url = getEndpoint();
    if (!url) return;
    const utm = getUtm();
    const payload = {
      event_type: eventType,
      host: window.location.hostname || "www.alphasort.com",
      path: extra.path || getPathWithHash(),
      title: (document.title || "").slice(0, 180),
      referrer: (document.referrer || "").slice(0, 360),
      utm_source: utm.utm_source,
      utm_medium: utm.utm_medium,
      utm_campaign: utm.utm_campaign,
      viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`,
      tz: getTz(),
      lang: (navigator.language || "").slice(0, 32),
      nda_id: extra.nda_id || "",
      licensee: extra.licensee || "",
      slug: extra.slug || (document.body && document.body.getAttribute("data-vertical")) || "",
    };

    try {
      const body = JSON.stringify(payload);
      // text/plain avoids CORS preflight round-trip while still enforcing Origin allowlist server-side
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body,
        keepalive: true,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }).catch(() => {});
    } catch (_err) {
      /* ignore telemetry transport errors */
    }
  };

  // Initial pageview beacon
  sendEvent("pageview");

  // Track deep-link hash transitions inside documentation portals (e.g. #page=causal-theory-papers)
  let lastLoggedPath = getPathWithHash();
  window.addEventListener("hashchange", () => {
    const nextPath = getPathWithHash();
    if (nextPath !== lastLoggedPath) {
      lastLoggedPath = nextPath;
      sendEvent("pageview", { path: nextPath });
    }
  });

  // Track NDA vault unlocks (logs non-secret nda_id + licensee + slug only; NEVER raw token)
  window.addEventListener("alphasort:nda-unlocked", (ev) => {
    const d = (ev && ev.detail) || {};
    const m = d.meta || {};
    sendEvent("nda_unlock", {
      nda_id: String(m.nda_id || "").slice(0, 64),
      licensee: String(m.licensee || "").slice(0, 120),
      slug: String(d.slug || "").slice(0, 48),
    });
  });

  // Track NDA Live Advisor opens
  window.addEventListener("alphasort:advisor-opened", (ev) => {
    const d = (ev && ev.detail) || {};
    sendEvent("advisor_open", {
      nda_id: String(d.nda_id || "").slice(0, 64),
      licensee: String(d.licensee || "").slice(0, 120),
      slug: String(d.slug || "").slice(0, 48),
    });
  });

  // Track high-intent briefing / contact CTA clicks
  document.addEventListener("click", (ev) => {
    const link = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!link) return;
    const href = link.getAttribute("href") || "";
    if (href.startsWith("mailto:") || href.includes("#briefing")) {
      sendEvent("briefing_click", { path: `${window.location.pathname || "/"} -> ${href.slice(0, 80)}` });
    }
  });
})();
