/* alphasort — NDA-Gated Live Technical Advisor Widget
 * Strictly dormant behind the AES-256-GCM NDA firewall: only mounts when
 * window.ALPHASORT_VAULT dispatches "alphasort:nda-unlocked", and purges all
 * chat state immediately on "alphasort:nda-locked".
 *
 * When the remote hardware advisor endpoint is configured and online, routes
 * authenticated Bearer NDA requests to POST <endpoint>/v1/chat. When offline or
 * unconfigured, degrades gracefully to Local Vault Q&A directly from the
 * already-decrypted vertical briefing and 11-tier product catalog in RAM.
 */
(() => {
  "use strict";

  const cfg = window.ALPHASORT_CONFIG || {};
  const vault = window.ALPHASORT_VAULT;

  let activeSession = null; // { slug, meta, briefing }
  let sessionEpoch = 0;
  let liveEndpoint = "";
  let hardwareOnline = false;
  let sending = false;
  let activeChatCtrl = null;
  let chatHistory = [];
  let fabBtn = null;
  let drawerEl = null;
  let statusDot = null;
  let statusText = null;
  let fabDot = null;
  let msgList = null;
  let inputEl = null;
  let sendBtn = null;
  let promptButtons = [];

  const isLocalHost = () => {
    const h = window.location.hostname || "";
    return h === "127.0.0.1" || h === "localhost" || h.startsWith("192.168.");
  };

  const resolveEndpoint = () => {
    const liveCfg = window.ALPHASORT_CONFIG || cfg;
    const configured = String(liveCfg.liveAgentEndpoint || "").trim().replace(/\/+$/, "");
    if (configured) return configured;
    // Allow ?agent=http://... override strictly during local/LAN testing
    if (isLocalHost()) {
      try {
        const params = new URLSearchParams(window.location.search);
        const q = (params.get("agent") || "").trim().replace(/\/+$/, "");
        if (q && /^https?:\/\/(127\.0\.0\.1|localhost|192\.168\.\d{1,3}\.\d{1,3})(:\d{1,5})?$/.test(q)) {
          return q;
        }
      } catch (_err) {
        /* ignore */
      }
    }
    return "";
  };

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  };

  const appendMessage = (role, text, metaLabel) => {
    if (!msgList) return;
    const box = el("div", `la-msg ${role === "user" ? "is-user" : "is-bot"}`, text);
    if (metaLabel) {
      box.appendChild(el("span", "la-msg-meta", metaLabel));
    }
    msgList.appendChild(box);
    msgList.scrollTop = msgList.scrollHeight;
  };

  const updateStatusUi = () => {
    if (statusDot) statusDot.classList.toggle("is-online", hardwareOnline);
    if (fabDot) fabDot.classList.toggle("is-online", hardwareOnline);
    if (statusText) {
      statusText.textContent = hardwareOnline
        ? "Live Hardware Advisor Online · NDA Scope Enforced"
        : "Local Vault Advisor · Live Hardware Offline";
    }
  };

  let probingHealth = false;

  const probeHardwareHealth = async (allowRetry = false) => {
    liveEndpoint = resolveEndpoint();
    if (!liveEndpoint) {
      hardwareOnline = false;
      updateStatusUi();
      return;
    }
    if (probingHealth) return;
    probingHealth = true;
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 6000) : null;
    try {
      const resp = await fetch(`${liveEndpoint}/v1/health`, {
        method: "GET",
        cache: "no-store",
        signal: ctrl ? ctrl.signal : undefined
      });
      if (resp.ok) {
        const data = await resp.json();
        hardwareOnline = Boolean(data && data.online);
      } else {
        hardwareOnline = false;
      }
    } catch (_err) {
      hardwareOnline = false;
    } finally {
      probingHealth = false;
      if (timer) window.clearTimeout(timer);
      updateStatusUi();
      if (!hardwareOnline && allowRetry && activeSession) {
        window.setTimeout(() => {
          if (activeSession && !hardwareOnline) probeHardwareHealth(false);
        }, 4000);
      }
    }
  };

  /* Deterministic zero-backend fallback answering straight from decrypted vault JSON */
  const answerFromLocalVault = (question) => {
    const b = activeSession ? activeSession.briefing : null;
    if (!b) return "No decrypted vertical briefing is loaded.";
    const q = question.toLowerCase();
    const prod = b.products || {};
    const tiers = Array.isArray(prod.tiers) ? prod.tiers : [];
    const fmtUsd = (n) => `$${Math.round(Number(n) || 0).toLocaleString("en-US")}`;

    if (q.includes("tier") || q.includes("hardware") || q.includes("throughput") || q.includes("price") || q.includes("quote") || q.includes("pilot") || q.includes("tco")) {
      if (tiers.length) {
        const pick = [tiers[0], tiers[2], tiers[5], tiers[7], tiers[9], tiers[tiers.length - 1]].filter(Boolean);
        const lines = [
          `${b.name} (${b.sku}) — ${tiers.length}-Tier Hardware & Throughput Summary (${prod.primary_metric || "Throughput"}):`,
          ""
        ];
        pick.forEach((t) => {
          lines.push(
            `• ${t.name}: ${t.primary_throughput_display} (${t.secondary_throughput_display}) · ${t.system_watts} W · SW ${fmtUsd(t.annual_sw_license_usd)}/yr · 3-Yr All-In ${fmtUsd(t.all_in_3yr_turnkey_usd)} [${t.evidence_badge}]`
          );
        });
        lines.push("");
        lines.push(`90-Day Pilot: ${fmtUsd(tiers[0].pilot_90d_usd)} (100% credited to Year-1 software license upon conversion).`);
        return lines.join("\n");
      }
    }

    if (q.includes("safety") || q.includes("interlock") || q.includes("compliance") || q.includes("defense") || q.includes("adversarial")) {
      const def = b.defenses || {};
      const items = Array.isArray(def.items) ? def.items : (Array.isArray(def.cards) ? def.cards : []);
      const lines = [`${b.name} (${b.sku}) — Adversarial & Safety Boundary:`];
      if (def.summary) lines.push(def.summary);
      items.slice(0, 4).forEach((it) => {
        lines.push(`• ${it.title || it.attack || "Control"}: ${it.body || it.mitigation || it.detail || ""}`);
      });
      if (lines.length === 1) {
        lines.push("Operates strictly passive or advisory alongside customer-certified physical safety interlocks (optical fail-open switches, protection relays, certified safety PLCs, or external FIPS 140-3 HSMs).");
      }
      return lines.join("\n");
    }

    if (q.includes("bench") || q.includes("verify") || q.includes("provenance") || q.includes("latency")) {
      const bm = b.benchmarks || {};
      const lines = [`${b.name} (${b.sku}) — Verified Benchmarks & Provenance:`];
      if (bm.summary) lines.push(bm.summary);
      if (prod.anchor_provenance) lines.push(prod.anchor_provenance);
      if (prod.methodology_note) lines.push(prod.methodology_note);
      return lines.join("\n\n");
    }

    const hw = b.how_it_works || {};
    const steps = Array.isArray(hw.steps) ? hw.steps : [];
    const out = [`${b.name} (${b.sku}) — How It Works:`];
    if (b.tagline) out.push(b.tagline);
    if (hw.summary) out.push(hw.summary);
    steps.slice(0, 4).forEach((st) => {
      out.push(`• ${st.title || st.step || "Stage"}: ${st.body || st.detail || ""}`);
    });
    out.push("\nAsk about hardware tiers, throughput quotes, verified benchmarks, or safety interlocks — or connect when live hardware advisor is online for full interactive Q&A.");
    return out.join("\n");
  };

  const setSendingState = (busy) => {
    sending = busy;
    if (sendBtn) {
      sendBtn.disabled = busy;
      sendBtn.textContent = busy ? "..." : "Ask";
    }
    promptButtons.forEach((b) => {
      b.disabled = busy;
    });
  };

  const handleSend = async (rawQuestion) => {
    const question = String(rawQuestion || "").trim();
    if (!question || !activeSession || sending) return;
    const myEpoch = sessionEpoch;
    if (inputEl) inputEl.value = "";
    appendMessage("user", question);
    setSendingState(true);

    const pendingEl = el("div", "la-msg is-bot", "Analyzing verified architecture & hardware tiers...");
    if (msgList) {
      msgList.appendChild(pendingEl);
      msgList.scrollTop = msgList.scrollHeight;
    }

    const token = vault ? vault.loadSessionToken() : "";
    let repliedLive = false;

    if (liveEndpoint && token) {
      const ctrl = typeof AbortController === "function" ? new AbortController() : null;
      activeChatCtrl = ctrl;
      const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 95000) : null;
      try {
        const resp = await fetch(`${liveEndpoint}/v1/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            slug: activeSession.slug,
            message: question,
            history: chatHistory.slice(-10)
          }),
          signal: ctrl ? ctrl.signal : undefined
        });
        const data = await resp.json();
        if (myEpoch !== sessionEpoch || !activeSession) return;
        if (resp.ok && data && data.ok) {
          hardwareOnline = true;
          updateStatusUi();
          const tools = Array.isArray(data.tools_used) && data.tools_used.length
            ? ` · Tools: ${data.tools_used.join(", ")}`
            : "";
          pendingEl.remove();
          appendMessage(
            "bot",
            data.reply,
            `Live Hardware Advisor · ${data.latency_ms || 0} ms${tools}`
          );
          chatHistory.push({ role: "user", content: question });
          chatHistory.push({ role: "assistant", content: data.reply });
          repliedLive = true;
        } else if (resp.status === 401 || resp.status === 403 || resp.status === 429) {
          pendingEl.remove();
          appendMessage("bot", (data && data.error) || "NDA session verification rejected this request.", `HTTP ${resp.status}`);
          repliedLive = true;
        }
      } catch (_err) {
        if (myEpoch !== sessionEpoch || !activeSession) return;
        hardwareOnline = false;
        updateStatusUi();
      } finally {
        if (timer) window.clearTimeout(timer);
        if (activeChatCtrl === ctrl) activeChatCtrl = null;
      }
    }

    if (myEpoch !== sessionEpoch || !activeSession) {
      pendingEl.remove();
      setSendingState(false);
      return;
    }

    if (!repliedLive) {
      pendingEl.remove();
      const localReply = answerFromLocalVault(question);
      appendMessage(
        "bot",
        localReply,
        "Local Vault Advisor (Instant Offline Fallback · Decrypted Vault Data)"
      );
      chatHistory.push({ role: "user", content: question });
      chatHistory.push({ role: "assistant", content: localReply });
    }

    setSendingState(false);
    if (inputEl) inputEl.focus();
  };

  const ensureUi = () => {
    if (fabBtn && drawerEl) return;

    fabBtn = el("button", "la-fab");
    fabBtn.type = "button";
    fabBtn.hidden = true;
    fabBtn.setAttribute("aria-expanded", "false");
    fabDot = el("span", "la-dot");
    fabBtn.appendChild(fabDot);
    fabBtn.appendChild(el("span", "", "NDA Technical Advisor"));

    drawerEl = el("section", "la-drawer");
    drawerEl.hidden = true;
    drawerEl.setAttribute("aria-label", "NDA Technical Advisor Chat");

    const head = el("div", "la-head");
    const hLeft = el("div");
    hLeft.appendChild(el("h2", "la-title", "NDA Technical Advisor"));
    const stLine = el("div", "la-status-line");
    statusDot = el("span", "la-dot");
    statusText = el("span", "", "Checking advisor status...");
    stLine.appendChild(statusDot);
    stLine.appendChild(statusText);
    hLeft.appendChild(stLine);
    head.appendChild(hLeft);

    const closeBtn = el("button", "la-close-btn", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close technical advisor");
    closeBtn.addEventListener("click", () => {
      drawerEl.hidden = true;
      fabBtn.setAttribute("aria-expanded", "false");
    });
    head.appendChild(closeBtn);
    drawerEl.appendChild(head);

    const promptsBar = el("div", "la-prompts");
    promptButtons = [];
    [
      "How does this architecture work?",
      "Compare hardware tiers & throughput",
      "Explain safety interlocks & compliance",
      "Quote a 90-day pilot & 3-yr TCO"
    ].forEach((pText) => {
      const chip = el("button", "la-chip", pText);
      chip.type = "button";
      chip.addEventListener("click", () => handleSend(pText));
      promptButtons.push(chip);
      promptsBar.appendChild(chip);
    });
    drawerEl.appendChild(promptsBar);

    msgList = el("div", "la-messages");
    drawerEl.appendChild(msgList);

    const form = el("form", "la-form");
    inputEl = el("input", "la-input");
    inputEl.type = "text";
    inputEl.placeholder = "Ask about architecture, hardware tiers, or TCO...";
    inputEl.setAttribute("aria-label", "Ask NDA Technical Advisor");
    sendBtn = el("button", "la-send-btn", "Ask");
    sendBtn.type = "submit";
    form.appendChild(inputEl);
    form.appendChild(sendBtn);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      handleSend(inputEl.value);
    });
    drawerEl.appendChild(form);

    fabBtn.addEventListener("click", () => {
      const opening = drawerEl.hidden;
      drawerEl.hidden = !opening;
      fabBtn.setAttribute("aria-expanded", String(opening));
      if (opening) {
        if (!hardwareOnline) probeHardwareHealth(false);
        if (inputEl) inputEl.focus();
      }
    });

    document.body.appendChild(fabBtn);
    document.body.appendChild(drawerEl);
  };

  window.addEventListener("alphasort:nda-unlocked", (ev) => {
    const detail = (ev && ev.detail) || {};
    if (!detail.slug || !detail.briefing) return;
    ensureUi();
    if (activeChatCtrl) {
      activeChatCtrl.abort();
      activeChatCtrl = null;
    }
    sessionEpoch += 1;
    activeSession = detail;
    chatHistory = [];
    setSendingState(false);
    if (msgList) msgList.replaceChildren();
    fabBtn.hidden = false;
    drawerEl.hidden = true;
    fabBtn.setAttribute("aria-expanded", "false");

    const vName = detail.briefing.name || detail.slug;
    const ndaId = (detail.meta && detail.meta.nda_id) || "Authorized";
    appendMessage(
      "bot",
      `Authenticated under ${ndaId} for ${vName}. Ask me about mechanism of action, verified benchmarks, safety interlocks, or any of the 11 hardware & licensing tiers.`,
      "NDA Session Active"
    );
    probeHardwareHealth(true);
  });

  window.addEventListener("alphasort:nda-locked", () => {
    sessionEpoch += 1;
    if (activeChatCtrl) {
      activeChatCtrl.abort();
      activeChatCtrl = null;
    }
    activeSession = null;
    chatHistory = [];
    hardwareOnline = false;
    setSendingState(false);
    if (msgList) msgList.replaceChildren();
    if (drawerEl) drawerEl.hidden = true;
    if (fabBtn) fabBtn.hidden = true;
  });
})();
