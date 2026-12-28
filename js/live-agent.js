/* alphasort — NDA-Gated Live Technical Advisor Widget
 * Strictly dormant behind the AES-256-GCM NDA firewall: only mounts when
 * window.ALPHASORT_VAULT dispatches "alphasort:nda-unlocked", and purges all
 * chat state immediately on "alphasort:nda-locked".
 *
 * Features:
 *  - Live GPU + MCP NDA-scoped advisor when online; seamless Local Vault Q&A fallback when offline
 *  - Detachable, draggable (mouse/touch Pointer Events), resizable floating panel with Dock toggle
 *  - Built-in Voice-to-Text dictation (Web Speech API) with live interim transcript & Auto-Send toggle
 *  - Zero third-party scripts, zero inline HTML styles, strict CSP compliant
 */
(() => {
  "use strict";

  const cfg = window.ALPHASORT_CONFIG || {};
  const vault = window.ALPHASORT_VAULT;
  const SpeechRecCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  let activeSession = null; // { slug, meta, briefing }
  let sessionEpoch = 0;
  let liveEndpoint = "";
  let hardwareOnline = false;
  let probingHealth = false;
  let sending = false;
  let activeChatCtrl = null;
  let chatHistory = [];
  let transcriptLog = [];
  const TOKEN_REDACT_RE = /AS-NDA-[A-Z0-9-]{8,}/gi;

  // Detach / drag state
  let isDetached = false;
  let dragState = null;

  // Voice-to-text & Read-aloud TTS state
  let recognition = null;
  let isListening = false;
  let voiceAutoSend = true;
  let voiceFinalTranscript = "";
  let voiceLatestInterim = "";
  let voiceBaseInput = "";
  let voiceToastTimer = null;
  const speechSynth = typeof window.speechSynthesis !== "undefined" ? window.speechSynthesis : null;
  let ttsEnabled = false;

  // DOM refs
  let fabBtn = null;
  let drawerEl = null;
  let headEl = null;
  let exportBtn = null;
  let ttsBtn = null;
  let detachBtn = null;
  let statusDot = null;
  let statusText = null;
  let fabDot = null;
  let msgList = null;
  let promptsBarEl = null;
  let theoryLinkEl = null;
  let wikiLinkEl = null;
  let voiceBarEl = null;
  let voicePulseEl = null;
  let voiceStatusTextEl = null;
  let voiceAutoBtn = null;
  let micBtn = null;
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

  const svgIcon = (viewBox, paths, size = 14) => {
    const ns = "http://www.w3.org/2000/svg";
    const s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", viewBox);
    s.setAttribute("width", String(size));
    s.setAttribute("height", String(size));
    s.setAttribute("fill", "none");
    s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.9");
    s.setAttribute("stroke-linecap", "round");
    s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    paths.forEach((d) => {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      s.appendChild(p);
    });
    return s;
  };

  const appendMessage = (role, text, metaLabel) => {
    if (!msgList) return;
    const box = el("div", `la-msg ${role === "user" ? "is-user" : "is-bot"}`, text);
    if (metaLabel) {
      box.appendChild(el("span", "la-msg-meta", metaLabel));
    }
    msgList.appendChild(box);
    msgList.scrollTop = msgList.scrollHeight;
    transcriptLog.push({
      role: role === "user" ? "user" : "assistant",
      text: String(text || ""),
      meta: String(metaLabel || ""),
      ts: new Date().toISOString()
    });
  };

  const exportDiligenceBrief = () => {
    if (!activeSession || !transcriptLog.length) return;
    const meta = activeSession.meta || {};
    const ndaId = String(meta.nda_id || "NDA-AUTHORIZED").replace(TOKEN_REDACT_RE, "[redacted]");
    const licensee = String(meta.licensee || "Authorized Evaluator").replace(TOKEN_REDACT_RE, "[redacted]");
    const portalName = String((activeSession.briefing && (activeSession.briefing.name || activeSession.briefing.title)) || activeSession.slug || "Portal");
    const safeSlug = String(activeSession.slug || "brief").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    const stampIso = new Date().toISOString();
    const stampDay = stampIso.slice(0, 10).replace(/-/g, "");
    const lines = [
      `# alphasort — Confidential NDA Diligence Brief (${portalName})`,
      "",
      `> **CONFIDENTIAL — MUTUAL NDA ACCESS ONLY**`,
      `> **Grant ID:** \`${ndaId}\` · **Licensee:** ${licensee} · **Generated (UTC):** ${stampIso}`,
      `> **Portal:** ${window.location.href.split("?")[0]}`,
      "",
      "---",
      "",
      "## Technical Q&A Transcript",
      ""
    ];
    let qNum = 0;
    transcriptLog.forEach((entry) => {
      const cleanText = String(entry.text || "").replace(TOKEN_REDACT_RE, "[redacted]");
      if (entry.role === "user") {
        qNum += 1;
        lines.push(`### Q${qNum} · Evaluator (${entry.ts.replace("T", " ").replace(/\.\d+Z$/, " UTC")})`);
        lines.push("");
        lines.push(cleanText);
        lines.push("");
      } else {
        const prov = entry.meta ? ` *(${entry.meta.replace(TOKEN_REDACT_RE, "[redacted]")})*` : "";
        lines.push(`**alphasort Technical Advisor**${prov}`);
        lines.push("");
        lines.push(cleanText);
        lines.push("");
        lines.push("---");
        lines.push("");
      }
    });
    lines.push("*Exported locally in browser under mutual NDA. Raw access credentials are automatically redacted. Hardware scaling projections and planned certification milestones remain subject to formal engineering review.*");
    const blob = new Blob([lines.join("\n") + "\n"], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alphasort-diligence-${safeSlug}-${stampDay}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    if (exportBtn) {
      const prev = exportBtn.lastChild;
      if (prev) prev.textContent = "Saved";
      exportBtn.classList.add("is-active");
      window.setTimeout(() => {
        if (exportBtn && exportBtn.lastChild) exportBtn.lastChild.textContent = "Export";
        if (exportBtn) exportBtn.classList.remove("is-active");
      }, 1800);
    }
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

  /* Detach / Drag / Dock window management (CSSOM left/top/width/height only — CSP safe) */
  const clampDetachedPosition = () => {
    if (!drawerEl || !isDetached || drawerEl.hidden) return;
    const pad = 8;
    const maxW = Math.max(300, window.innerWidth - pad * 2);
    const maxH = Math.max(260, window.innerHeight - pad * 2);
    if (drawerEl.style.width && parseFloat(drawerEl.style.width) > maxW) {
      drawerEl.style.width = `${Math.round(maxW)}px`;
    }
    if (drawerEl.style.height && parseFloat(drawerEl.style.height) > maxH) {
      drawerEl.style.height = `${Math.round(maxH)}px`;
    }
    const rect = drawerEl.getBoundingClientRect();
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - Math.min(rect.height, 110) - pad);
    const curLeft = parseFloat(drawerEl.style.left);
    const curTop = parseFloat(drawerEl.style.top);
    const nextLeft = Math.min(maxLeft, Math.max(pad, Number.isFinite(curLeft) ? curLeft : rect.left));
    const nextTop = Math.min(maxTop, Math.max(pad, Number.isFinite(curTop) ? curTop : rect.top));
    drawerEl.style.left = `${Math.round(nextLeft)}px`;
    drawerEl.style.top = `${Math.round(nextTop)}px`;
  };

  const updateDetachButtonUi = () => {
    if (!detachBtn) return;
    detachBtn.classList.toggle("is-active", isDetached);
    detachBtn.setAttribute("aria-pressed", String(isDetached));
    detachBtn.title = isDetached ? "Dock panel back to bottom-right" : "Detach panel to move & resize freely";
    detachBtn.setAttribute("aria-label", detachBtn.title);
    detachBtn.replaceChildren(
      svgIcon(
        "0 0 24 24",
        isDetached
          ? ["M15 3h6v6", "M9 21H3v-6", "M21 3l-7 7", "M3 21l7-7"]
          : ["M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6", "M15 3h6v6", "M10 14L21 3"],
        13
      ),
      el("span", "", isDetached ? "Dock" : "Detach")
    );
  };

  const detachDrawer = (explicitLeft, explicitTop) => {
    if (!drawerEl) return;
    const rect = drawerEl.getBoundingClientRect();
    isDetached = true;
    drawerEl.classList.add("is-detached");
    const targetLeft = Number.isFinite(explicitLeft)
      ? explicitLeft
      : Math.max(16, Math.round((window.innerWidth - rect.width) / 2));
    const targetTop = Number.isFinite(explicitTop)
      ? explicitTop
      : Math.max(24, Math.round((window.innerHeight - rect.height) / 2));
    drawerEl.style.left = `${targetLeft}px`;
    drawerEl.style.top = `${targetTop}px`;
    clampDetachedPosition();
    updateDetachButtonUi();
  };

  const dockDrawer = () => {
    if (!drawerEl) return;
    isDetached = false;
    dragState = null;
    drawerEl.classList.remove("is-detached", "is-dragging");
    drawerEl.style.left = "";
    drawerEl.style.top = "";
    drawerEl.style.width = "";
    drawerEl.style.height = "";
    updateDetachButtonUi();
  };

  /* Optional Read-Aloud TTS (window.speechSynthesis — zero third-party scripts, muted by default) */
  const stopSpeaking = () => {
    if (!speechSynth) return;
    try {
      speechSynth.cancel();
    } catch (_err) {
      /* ignore */
    }
  };

  const speakText = (rawText) => {
    if (!ttsEnabled || !speechSynth || !activeSession) return;
    const clean = String(rawText || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[*_`#>]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1200);
    if (!clean) return;
    stopSpeaking();
    try {
      const utt = new SpeechSynthesisUtterance(clean);
      utt.lang = navigator.language || "en-US";
      utt.rate = 1.03;
      speechSynth.speak(utt);
    } catch (_err) {
      /* ignore */
    }
  };

  const updateTtsButtonUi = () => {
    if (!ttsBtn) return;
    ttsBtn.classList.toggle("is-active", ttsEnabled);
    ttsBtn.setAttribute("aria-pressed", String(ttsEnabled));
    ttsBtn.title = !speechSynth
      ? "Read-aloud speech synthesis is not available in this browser"
      : (ttsEnabled ? "Read-aloud replies ON (click to mute)" : "Read-aloud replies OFF (click to enable)");
    ttsBtn.setAttribute("aria-label", ttsBtn.title);
    ttsBtn.replaceChildren(
      svgIcon(
        "0 0 24 24",
        ttsEnabled
          ? ["M11 5L6 9H2v6h4l5 4V5z", "M15.54 8.46a5 5 0 0 1 0 7.07", "M19.07 4.93a10 10 0 0 1 0 14.14"]
          : ["M11 5L6 9H2v6h4l5 4V5z", "M23 9l-6 6", "M17 9l6 6"],
        14
      )
    );
  };

  /* Voice-to-Text (Web Speech API) */
  const clearVoiceToastTimer = () => {
    if (voiceToastTimer) {
      window.clearTimeout(voiceToastTimer);
      voiceToastTimer = null;
    }
  };

  const showVoiceBar = (message, listeningMode, autoHideMs = 0) => {
    clearVoiceToastTimer();
    if (!voiceBarEl || !voiceStatusTextEl) return;
    voiceBarEl.hidden = false;
    voiceBarEl.classList.toggle("is-info", !listeningMode);
    if (voicePulseEl) voicePulseEl.hidden = !listeningMode;
    voiceStatusTextEl.textContent = message;
    if (autoHideMs > 0) {
      voiceToastTimer = window.setTimeout(() => {
        voiceToastTimer = null;
        if (!isListening) hideVoiceBar();
      }, autoHideMs);
    }
  };

  const hideVoiceBar = () => {
    clearVoiceToastTimer();
    if (voiceBarEl) voiceBarEl.hidden = true;
  };

  const updateVoiceToggleUi = () => {
    if (!voiceAutoBtn) return;
    voiceAutoBtn.classList.toggle("is-on", voiceAutoSend);
    voiceAutoBtn.setAttribute("aria-pressed", String(voiceAutoSend));
    voiceAutoBtn.textContent = voiceAutoSend ? "Auto-send: On" : "Auto-send: Off";
  };

  const resetMicUi = () => {
    isListening = false;
    if (micBtn) {
      micBtn.classList.remove("is-listening");
      micBtn.setAttribute("aria-pressed", "false");
      micBtn.title = SpeechRecCtor
        ? "Voice-to-text dictation (Alt+M)"
        : "Voice input requires Chrome, Edge, or Safari";
    }
  };

  const stopVoiceInput = (silent = false, hardAbort = true) => {
    const rec = recognition;
    if (!hardAbort && rec && isListening) {
      // Graceful stop: let onend flush any captured final/interim transcript
      try {
        rec.stop();
        return;
      } catch (_err) {
        /* fall through to hard abort */
      }
    }
    resetMicUi();
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        if (typeof rec.abort === "function") rec.abort();
        else rec.stop();
      } catch (_err) {
        /* ignore */
      }
      recognition = null;
    }
    if (silent) hideVoiceBar();
  };

  const startVoiceInput = () => {
    if (!activeSession || sending) return;
    stopSpeaking();
    if (!SpeechRecCtor) {
      showVoiceBar("Voice input requires Chrome, Edge, or Safari SpeechRecognition.", false, 4500);
      return;
    }
    if (isListening) {
      stopVoiceInput(false, false);
      return;
    }

    try {
      const rec = new SpeechRecCtor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.lang = navigator.language || "en-US";

      voiceBaseInput = inputEl ? inputEl.value.trim() : "";
      voiceFinalTranscript = "";
      voiceLatestInterim = "";
      recognition = rec;
      isListening = true;

      if (micBtn) {
        micBtn.classList.add("is-listening");
        micBtn.setAttribute("aria-pressed", "true");
        micBtn.title = "Stop voice dictation";
      }
      showVoiceBar("Listening… speak your technical question", true);

      rec.onresult = (event) => {
        if (!isListening || !activeSession) return;
        let interim = "";
        let finalChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = (res && res[0] && res[0].transcript) ? res[0].transcript : "";
          if (res.isFinal) {
            finalChunk += text;
          } else {
            interim += text;
          }
        }
        if (finalChunk) {
          voiceFinalTranscript = `${voiceFinalTranscript} ${finalChunk}`.trim();
        }
        voiceLatestInterim = interim.trim();
        const combined = [voiceBaseInput, voiceFinalTranscript, voiceLatestInterim].filter(Boolean).join(" ").trim();
        if (inputEl) inputEl.value = combined;
        showVoiceBar(combined ? `Heard: "${combined.slice(-64)}"` : "Listening… speak your technical question", true);
      };

      rec.onerror = (event) => {
        const errCode = (event && event.error) || "unknown";
        stopVoiceInput(false, true);
        if (errCode === "not-allowed" || errCode === "service-not-allowed") {
          showVoiceBar("Microphone permission denied — enable mic access in browser settings.", false, 4500);
        } else if (errCode === "no-speech") {
          showVoiceBar("No speech detected — click the mic and try again.", false, 4200);
        } else if (errCode !== "aborted") {
          showVoiceBar(`Voice input stopped (${errCode}).`, false, 4200);
        } else {
          hideVoiceBar();
        }
      };

      rec.onend = () => {
        const captured = voiceFinalTranscript || voiceLatestInterim;
        const spoken = [voiceBaseInput, captured].filter(Boolean).join(" ").trim();
        const wasListening = isListening;
        recognition = null;
        resetMicUi();
        hideVoiceBar();
        if (wasListening && activeSession && spoken) {
          if (inputEl) inputEl.value = spoken;
          if (voiceAutoSend && !sending) {
            handleSend(spoken);
          } else if (inputEl) {
            inputEl.focus();
          }
        }
      };

      rec.start();
    } catch (_err) {
      stopVoiceInput(false, true);
      showVoiceBar("Could not start microphone dictation.", false, 3500);
    }
  };

  /* Deterministic zero-backend fallback answering straight from decrypted vault JSON */
  const answerFromLocalVault = (question) => {
    const b = activeSession ? activeSession.briefing : null;
    if (!b) return "No decrypted NDA briefing is loaded.";
    const q = question.toLowerCase();

    // Non-vertical NDA showcase/docs portals (portfolio, protocol, gateway, harness, mcp-docs)
    if (!b.products || !Array.isArray(b.products.tiers)) {
      const lines = [b.title || b.name || "alphasort NDA Portal"];
      if (b.subtitle) lines.push(b.subtitle);
      const hls = Array.isArray(b.highlights) ? b.highlights : [];
      if (hls.length) {
        lines.push("");
        hls.slice(0, 6).forEach((h) => {
          lines.push(`• ${h.val}: ${h.label || h.lbl || ""}`);
        });
      }
      if (Array.isArray(b.pages) && b.pages.length) {
        const navLabels = b.nav_labels || {};
        lines.push(`\nLoaded ${b.pages.length} decrypted technical documentation pages (including ${navLabels.theory || "Causal Theory & Papers"}).`);
      }
      return lines.join("\n");
    }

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
    if (micBtn) {
      micBtn.disabled = busy;
    }
    promptButtons.forEach((b) => {
      b.disabled = busy;
    });
  };

  const handleSend = async (rawQuestion) => {
    const question = String(rawQuestion || "").trim();
    if (!question || !activeSession || sending) return;
    stopSpeaking();
    if (isListening) stopVoiceInput(true);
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
          speakText(data.reply);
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
      speakText(localReply);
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

    headEl = el("div", "la-head");
    const hLeft = el("div", "la-head-left");
    const titleRow = el("div", "la-title-row");
    const grip = el("span", "la-grip");
    grip.title = "Drag header to detach and move anywhere";
    grip.appendChild(svgIcon("0 0 24 24", ["M9 5h.01", "M9 12h.01", "M9 19h.01", "M15 5h.01", "M15 12h.01", "M15 19h.01"], 14));
    titleRow.appendChild(grip);
    titleRow.appendChild(el("h2", "la-title", "NDA Technical Advisor"));
    hLeft.appendChild(titleRow);

    const stLine = el("div", "la-status-line");
    statusDot = el("span", "la-dot");
    statusText = el("span", "", "Checking advisor status...");
    stLine.appendChild(statusDot);
    stLine.appendChild(statusText);
    hLeft.appendChild(stLine);
    headEl.appendChild(hLeft);

    const hActions = el("div", "la-head-actions");
    exportBtn = el("button", "la-icon-btn");
    exportBtn.type = "button";
    exportBtn.title = "Export watermarked Markdown diligence brief (.md)";
    exportBtn.setAttribute("aria-label", "Export diligence brief as Markdown");
    exportBtn.appendChild(
      svgIcon("0 0 24 24", ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M7 10l5 5 5-5", "M12 15V3"], 13)
    );
    exportBtn.appendChild(el("span", "", "Export"));
    exportBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      exportDiligenceBrief();
    });
    hActions.appendChild(exportBtn);

    if (speechSynth) {
      ttsBtn = el("button", "la-icon-btn");
      ttsBtn.type = "button";
      updateTtsButtonUi();
      ttsBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        ttsEnabled = !ttsEnabled;
        if (!ttsEnabled) stopSpeaking();
        updateTtsButtonUi();
      });
      hActions.appendChild(ttsBtn);
    }

    detachBtn = el("button", "la-icon-btn");
    detachBtn.type = "button";
    updateDetachButtonUi();
    detachBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (isDetached) {
        dockDrawer();
      } else {
        detachDrawer();
      }
    });
    hActions.appendChild(detachBtn);

    const closeBtn = el("button", "la-icon-btn la-close-btn", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close technical advisor");
    closeBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      stopSpeaking();
      stopVoiceInput(true);
      drawerEl.hidden = true;
      fabBtn.setAttribute("aria-expanded", "false");
    });
    hActions.appendChild(closeBtn);
    headEl.appendChild(hActions);
    drawerEl.appendChild(headEl);

    // Header pointer drag-to-detach & free viewport positioning
    headEl.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      if (ev.target && ev.target.closest("button")) return;
      const rect = drawerEl.getBoundingClientRect();
      if (!isDetached) {
        detachDrawer(rect.left, rect.top);
      }
      dragState = {
        pointerId: ev.pointerId,
        offsetX: ev.clientX - rect.left,
        offsetY: ev.clientY - rect.top
      };
      drawerEl.classList.add("is-dragging");
      if (typeof headEl.setPointerCapture === "function") {
        try {
          headEl.setPointerCapture(ev.pointerId);
        } catch (_err) {
          /* ignore */
        }
      }
    });

    headEl.addEventListener("pointermove", (ev) => {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      drawerEl.style.left = `${Math.round(ev.clientX - dragState.offsetX)}px`;
      drawerEl.style.top = `${Math.round(ev.clientY - dragState.offsetY)}px`;
      clampDetachedPosition();
    });

    const endDrag = (ev) => {
      if (!dragState || (ev && ev.pointerId !== dragState.pointerId)) return;
      dragState = null;
      drawerEl.classList.remove("is-dragging");
      if (ev && typeof headEl.releasePointerCapture === "function") {
        try {
          headEl.releasePointerCapture(ev.pointerId);
        } catch (_err) {
          /* ignore */
        }
      }
    };
    headEl.addEventListener("pointerup", endDrag);
    headEl.addEventListener("pointercancel", endDrag);
    headEl.addEventListener("dblclick", (ev) => {
      if (ev.target && ev.target.closest("button")) return;
      if (isDetached) dockDrawer();
      else detachDrawer();
    });

    promptsBarEl = el("div", "la-prompts");
    promptButtons = [];
    theoryLinkEl = el("a", "la-chip la-theory-link", "Causal Theory & Papers →");
    theoryLinkEl.hidden = true;
    wikiLinkEl = el("a", "la-chip la-theory-link", "Knowledge Wiki →");
    wikiLinkEl.hidden = true;
    drawerEl.appendChild(promptsBarEl);

    msgList = el("div", "la-messages");
    drawerEl.appendChild(msgList);

    // Voice-to-text live status bar (hidden until mic active)
    voiceBarEl = el("div", "la-voice-bar");
    voiceBarEl.hidden = true;
    const vLeft = el("span", "la-voice-status");
    voicePulseEl = el("span", "la-voice-pulse");
    voiceStatusTextEl = el("span", "", "Listening…");
    vLeft.appendChild(voicePulseEl);
    vLeft.appendChild(voiceStatusTextEl);
    voiceAutoBtn = el("button", "la-voice-toggle");
    voiceAutoBtn.type = "button";
    updateVoiceToggleUi();
    voiceAutoBtn.addEventListener("click", () => {
      voiceAutoSend = !voiceAutoSend;
      updateVoiceToggleUi();
    });
    voiceBarEl.appendChild(vLeft);
    voiceBarEl.appendChild(voiceAutoBtn);
    drawerEl.appendChild(voiceBarEl);

    const form = el("form", "la-form");
    inputEl = el("input", "la-input");
    inputEl.type = "text";
    inputEl.placeholder = "Ask or click mic to speak…";
    inputEl.setAttribute("aria-label", "Ask NDA Technical Advisor");

    micBtn = el("button", "la-mic-btn");
    micBtn.type = "button";
    micBtn.setAttribute("aria-label", "Toggle voice-to-text dictation");
    micBtn.setAttribute("aria-pressed", "false");
    micBtn.title = SpeechRecCtor
      ? "Voice-to-text dictation (Alt+M)"
      : "Voice input requires Chrome, Edge, or Safari";
    micBtn.appendChild(
      svgIcon("0 0 24 24", ["M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z", "M19 10v2a7 7 0 0 1-14 0v-2", "M12 19v4", "M8 23h8"], 16)
    );
    micBtn.addEventListener("click", startVoiceInput);

    sendBtn = el("button", "la-send-btn", "Ask");
    sendBtn.type = "submit";
    form.appendChild(inputEl);
    form.appendChild(micBtn);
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
        if (isDetached) clampDetachedPosition();
        if (!hardwareOnline) probeHardwareHealth(false);
        if (activeSession) {
          window.dispatchEvent(new CustomEvent("alphasort:advisor-opened", {
            detail: {
              slug: activeSession.slug || "",
              nda_id: (activeSession.meta && activeSession.meta.nda_id) || "",
              licensee: (activeSession.meta && activeSession.meta.licensee) || "",
            }
          }));
        }
        if (inputEl) inputEl.focus();
      } else {
        stopSpeaking();
        stopVoiceInput(true);
      }
    });

    window.addEventListener("resize", clampDetachedPosition);
    window.addEventListener("pagehide", stopSpeaking);
    window.addEventListener("blur", () => {
      if (dragState) {
        dragState = null;
        if (drawerEl) drawerEl.classList.remove("is-dragging");
      }
    });
    window.addEventListener("keydown", (ev) => {
      if (!activeSession || !drawerEl || drawerEl.hidden) return;
      if (ev.altKey && (ev.key === "m" || ev.key === "M")) {
        ev.preventDefault();
        startVoiceInput();
      } else if (ev.key === "Escape") {
        if (isListening) {
          ev.preventDefault();
          stopVoiceInput(true, true);
        } else {
          drawerEl.hidden = true;
          fabBtn.setAttribute("aria-expanded", "false");
        }
      }
    });

    document.body.appendChild(fabBtn);
    document.body.appendChild(drawerEl);
  };

  window.addEventListener("alphasort:nda-unlocked", (ev) => {
    const detail = (ev && ev.detail) || {};
    if (!detail.slug || !detail.briefing) return;
    ensureUi();
    stopVoiceInput(true);
    if (activeChatCtrl) {
      activeChatCtrl.abort();
      activeChatCtrl = null;
    }
    sessionEpoch += 1;
    activeSession = detail;
    chatHistory = [];
    transcriptLog = [];
    setSendingState(false);
    if (theoryLinkEl) theoryLinkEl.hidden = true;
    if (wikiLinkEl) wikiLinkEl.hidden = true;
    if (msgList) msgList.replaceChildren();
    fabBtn.hidden = false;
    drawerEl.hidden = true;
    fabBtn.setAttribute("aria-expanded", "false");

    const vName = detail.briefing.name || detail.briefing.title || detail.slug;
    const ndaId = (detail.meta && detail.meta.nda_id) || "Authorized";
    if (promptsBarEl) {
      promptsBarEl.replaceChildren();
      promptButtons = [];
      const isShowcase = ["portfolio", "protocol", "gateway", "harness", "mcp-docs", "wiki"].includes(detail.slug);
      const chipLabels = isShowcase
        ? [
            "Explain the 2006 vs formal theory",
            "Security, compliance & zero-egress FAQ",
            "Summarize verified silicon benchmarks",
            "Intellectual property & moat summary"
          ]
        : [
            "How does this architecture work?",
            "Size hardware for my throughput & power",
            "Security, compliance & zero-egress FAQ",
            "Quote a 90-day pilot & 3-yr TCO"
          ];
      chipLabels.forEach((pText) => {
        const chip = el("button", "la-chip", pText);
        chip.type = "button";
        chip.addEventListener("click", () => handleSend(pText));
        promptButtons.push(chip);
        promptsBarEl.appendChild(chip);
      });
      if (theoryLinkEl) promptsBarEl.appendChild(theoryLinkEl);
      if (wikiLinkEl) promptsBarEl.appendChild(wikiLinkEl);
    }
    const scopes = (detail.meta && Array.isArray(detail.meta.scopes)) ? detail.meta.scopes : [];
    const navLabels = (detail.briefing && detail.briefing.nav_labels) || {};
    const p = window.location.pathname || "";
    if (theoryLinkEl) {
      if (scopes.includes("mcp-docs")) {
        let href = "../mcp-docs/#page=causal-theory-papers";
        if (p.includes("/mcp-docs")) {
          href = "#page=causal-theory-papers";
        } else if (p.includes("/products/")) {
          href = "../../../mcp-docs/#page=causal-theory-papers";
        } else if (/\/verticals\/[^/]+\//.test(p)) {
          href = "../../mcp-docs/#page=causal-theory-papers";
        }
        theoryLinkEl.href = href;
        theoryLinkEl.textContent = `${navLabels.theory || "Causal Theory & Papers"} →`;
        theoryLinkEl.hidden = false;
      } else {
        theoryLinkEl.hidden = true;
      }
    }
    if (wikiLinkEl) {
      if (scopes.includes("wiki") && !p.includes("/wiki")) {
        let whref = "../wiki/";
        if (p.includes("/products/")) {
          whref = "../../../wiki/";
        } else if (/\/verticals\/[^/]+\//.test(p)) {
          whref = "../../wiki/";
        }
        wikiLinkEl.href = whref;
        wikiLinkEl.textContent = `${navLabels.wiki || "Knowledge Wiki"} →`;
        wikiLinkEl.hidden = false;
      } else {
        wikiLinkEl.hidden = true;
      }
    }
    appendMessage(
      "bot",
      `Authenticated under ${ndaId} for ${vName}. Ask by text or click the microphone icon for voice-to-text, or drag the header / click Detach to float this panel anywhere.`,
      "NDA Session Active"
    );
    probeHardwareHealth(true);
  });

  window.addEventListener("alphasort:nda-locked", () => {
    sessionEpoch += 1;
    stopSpeaking();
    stopVoiceInput(true);
    if (activeChatCtrl) {
      activeChatCtrl.abort();
      activeChatCtrl = null;
    }
    activeSession = null;
    chatHistory = [];
    transcriptLog = [];
    hardwareOnline = false;
    setSendingState(false);
    dockDrawer();
    if (theoryLinkEl) theoryLinkEl.hidden = true;
    if (wikiLinkEl) wikiLinkEl.hidden = true;
    if (msgList) msgList.replaceChildren();
    if (drawerEl) drawerEl.hidden = true;
    if (fabBtn) fabBtn.hidden = true;
  });
})();
