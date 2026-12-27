/* alphasort — NDA Protocol & Agentic Harness Showcase Controller
 * Zero inline styles, zero innerHTML, strict CSP compatible, 100% data-driven from
 * decrypted ASV1 AES-256-GCM vault payload + compiled Rust WebAssembly module.
 */
(() => {
  "use strict";

  const cfg = window.ALPHASORT_CONFIG || {};
  const vault = window.ALPHASORT_VAULT;
  const pageSlug = (document.body && document.body.getAttribute("data-vertical")) || "protocol";
  const STORAGE_KEY = "alphasort_field_prefs_v1";

  let prefs = { theme: "dark" };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
  } catch (_err) { /* ignore */ }

  let repaintCanvas = null;
  const rootEl = document.documentElement;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const themeToggleBtn = document.getElementById("themeToggleBtn");

  const applyTheme = (theme) => {
    prefs.theme = theme === "light" ? "light" : "dark";
    rootEl.setAttribute("data-theme", prefs.theme);
    if (themeMeta) themeMeta.setAttribute("content", prefs.theme === "light" ? "#f4f7fb" : "#05070b");
    if (themeToggleBtn) {
      const isL = prefs.theme === "light";
      themeToggleBtn.setAttribute("aria-pressed", String(isL));
      themeToggleBtn.setAttribute("aria-label", isL ? "Switch to dark mode" : "Switch to light mode");
    }
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (_e) { /* ignore */ }
    if (repaintCanvas) repaintCanvas();
  };
  applyTheme(prefs.theme);
  if (themeToggleBtn) themeToggleBtn.addEventListener("click", () => applyTheme(prefs.theme === "light" ? "dark" : "light"));

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  };
  const clear = (n) => { while (n && n.firstChild) n.removeChild(n.firstChild); };
  const hex8 = (v) => (v >>> 0).toString(16).padStart(8, "0");

  const formatHexDump = (bytes) => {
    const lines = [];
    for (let i = 0; i < bytes.length; i += 16) {
      const off = i.toString(16).padStart(2, "0");
      const chunk = [];
      for (let j = 0; j < 16 && i + j < bytes.length; j += 1) {
        chunk.push(bytes[i + j].toString(16).padStart(2, "0"));
      }
      lines.push(`0x${off}: ${chunk.join(" ")}`);
    }
    return lines.join("\n");
  };

  const buildTable = (headers, rows) => {
    const table = el("table", "data-table");
    const thead = document.createElement("thead");
    const trH = document.createElement("tr");
    headers.forEach((h) => trH.appendChild(el("th", "", h)));
    thead.appendChild(trH);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      row.forEach((cell) => tr.appendChild(el("td", "", cell)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  };

  const gateSection = document.getElementById("ndaGateSection");
  const workbench = document.getElementById("ndaWorkbench");
  const statusPill = document.getElementById("ndaStatusPill");
  const tokenForm = document.getElementById("ndaTokenForm");
  const tokenInput = document.getElementById("ndaTokenInput");
  const tokenVisBtn = document.getElementById("tokenVisBtn");
  const unlockBtn = document.getElementById("ndaUnlockBtn");
  const gateStatus = document.getElementById("ndaGateStatus");
  const gateScopeLinks = document.getElementById("ndaScopeLinks");

  if (tokenVisBtn && tokenInput) {
    tokenVisBtn.addEventListener("click", () => {
      const h = tokenInput.type === "password";
      tokenInput.type = h ? "text" : "password";
      tokenVisBtn.textContent = h ? "Hide" : "Show";
      tokenVisBtn.setAttribute("aria-pressed", String(h));
    });
  }

  const setGateStatus = (msg, isError, scopes) => {
    if (!gateStatus) return;
    gateStatus.textContent = msg;
    gateStatus.classList.toggle("is-error", Boolean(isError));
    gateStatus.hidden = !msg;
    if (gateScopeLinks) {
      clear(gateScopeLinks);
      if (Array.isArray(scopes) && scopes.length) {
        scopes.filter((s) => s !== pageSlug).forEach((s) => {
          const isPort = s === "portfolio";
          const isSc = s === "protocol" || s === "gateway" || s === "harness" || s === "mcp-docs";
          const a = el("a", "v-switch-pill", isPort ? "Open Data Room →" : `Open ${s} →`);
          a.href = isPort ? "../verticals/" : isSc ? `../${s}/` : `../verticals/${s}/`;
          gateScopeLinks.appendChild(a);
        });
      }
    }
  };

  let rafId = 0;
  let activeResize = null;
  let activeBlobUrls = [];
  const cleanup = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (activeResize) {
      window.removeEventListener("resize", activeResize);
      activeResize = null;
    }
    activeBlobUrls.forEach((u) => {
      try { URL.revokeObjectURL(u); } catch (_e) { /* ignore */ }
    });
    activeBlobUrls = [];
    repaintCanvas = null;
  };

  const b64ToBlobUrl = (b64, mime) => {
    const bin = window.atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: mime }));
    activeBlobUrls.push(url);
    return url;
  };

  const lockBtn = document.getElementById("lockSessionBtn");
  if (lockBtn) {
    lockBtn.addEventListener("click", () => {
      cleanup();
      if (vault) vault.clearSessionToken();
      if (workbench) workbench.hidden = true;
      if (gateSection) gateSection.hidden = false;
      if (statusPill) {
        statusPill.textContent = "NDA Token Required";
        statusPill.className = "v-pill v-pill-lock";
      }
      if (tokenInput) { tokenInput.value = ""; tokenInput.focus(); }
      setGateStatus("Protocol vault session locked and decrypted memory purged.", false);
    });
  }

  const mountShowcase = (wasm, briefing, meta) => {
    cleanup();
    wasm.init();
    const mem = wasm.memory;

    // Hero hydration from decrypted payload
    const titleEl = document.getElementById("protoTitle");
    const subEl = document.getElementById("protoSubtitle");
    const badgeEl = document.getElementById("protoPrimaryBadge");
    if (titleEl && briefing.title) titleEl.textContent = briefing.title;
    if (subEl && briefing.subtitle) subEl.textContent = briefing.subtitle;
    if (badgeEl && briefing.badge_primary) badgeEl.textContent = briefing.badge_primary;

    // Session bar
    const sessMeta = document.getElementById("ndaSessionMeta");
    if (sessMeta) {
      clear(sessMeta);
      [
        ["NDA:", meta.nda_id],
        ["Licensee:", `${meta.licensee} (${meta.role || "NDA"})`],
        ["Expires:", (meta.expires_at || "").slice(0, 10)],
        ["Engine:", "Rust WASM (In-Memory)"],
      ].forEach(([k, v]) => {
        const span = el("span", "");
        span.appendChild(document.createTextNode(`${k} `));
        span.appendChild(el("strong", "", v));
        sessMeta.appendChild(span);
      });
    }

    // Behind-the-NDA Cross-Showcase Navigation Strip (decrypted labels, scoped to meta.scopes)
    const navStrip = document.getElementById("ndaNavStrip");
    if (navStrip) {
      clear(navStrip);
      const navLabels = briefing.nav_labels || {};
      const scopes = Array.isArray(meta.scopes) ? meta.scopes : [];
      navStrip.appendChild(el("span", "v-switch-label", "NDA Architecture Showcases:"));
      [
        ["protocol", "../protocol/", navLabels.protocol || "protocol", pageSlug === "protocol"],
        ["gateway", "../gateway/", navLabels.gateway || "gateway", pageSlug === "gateway"],
        ["harness", "../harness/", navLabels.harness || "harness", pageSlug === "harness"],
        ["mcp-docs", "../mcp-docs/", navLabels["mcp-docs"] || "mcp-docs", pageSlug === "mcp-docs"],
        ["mcp-docs", "../mcp-docs/#page=causal-theory-papers", `${navLabels.theory || "Causal Theory & Papers"} →`, false],
        ["portfolio", "../verticals/", navLabels.portfolio || "portfolio", pageSlug === "portfolio"],
      ].forEach(([sc, href, label, isCur]) => {
        if (!scopes.includes(sc)) return;
        const a = el("a", isCur ? "v-switch-pill is-current" : "v-switch-pill", label);
        a.href = href;
        if (isCur) a.setAttribute("aria-current", "page");
        navStrip.appendChild(a);
      });
    }

    // Dedicated Plug-and-Play Client Configs (on /gateway/)
    const gwCfgBody = document.getElementById("gatewayConfigsBody");
    if (gwCfgBody && briefing.configs) {
      clear(gwCfgBody);
      gwCfgBody.appendChild(el("p", "brief-lead", briefing.configs.lead || ""));
      const cfgGrid = el("div", "harness-grid");
      [
        ["Client Config A (Desktop Stdio)", briefing.configs.claude_desktop],
        ["Client Config B (IDE Stdio)", briefing.configs.cursor_mcp],
      ].forEach(([title, code]) => {
        if (!code) return;
        const panel = el("div", "harness-panel");
        const head = el("div", "cfg-panel-head");
        head.appendChild(el("div", "ctrl-heading", title));
        const copyBtn = el("button", "ctrl-btn", "Copy JSON");
        copyBtn.type = "button";
        copyBtn.onclick = async () => {
          try {
            await navigator.clipboard.writeText(code);
            copyBtn.textContent = "Copied ✓";
            window.setTimeout(() => { copyBtn.textContent = "Copy JSON"; }, 1800);
          } catch (_e) {
            copyBtn.textContent = "Select & Copy";
          }
        };
        head.appendChild(copyBtn);
        panel.appendChild(head);
        panel.appendChild(el("pre", "rpc-pre", code));
        cfgGrid.appendChild(panel);
      });
      gwCfgBody.appendChild(cfgGrid);
      if (briefing.configs.tools_headers && briefing.configs.tools_rows) {
        const tblW = el("div", "data-table-wrap");
        tblW.appendChild(buildTable(briefing.configs.tools_headers, briefing.configs.tools_rows));
        gwCfgBody.appendChild(tblW);
      }
    }

    // Dedicated Audited Red-Team Defense Matrix (on /harness/)
    const rtBody = document.getElementById("redteamBody");
    if (rtBody && briefing.redteam_matrix) {
      clear(rtBody);
      rtBody.appendChild(el("p", "brief-lead", briefing.redteam_matrix.lead || ""));
      const tblW = el("div", "data-table-wrap");
      tblW.appendChild(buildTable(briefing.redteam_matrix.headers || [], briefing.redteam_matrix.rows || []));
      rtBody.appendChild(tblW);
    }

    // Highlight KPI tiles
    const hlWrap = document.getElementById("protoHighlights");
    if (hlWrap) {
      clear(hlWrap);
      (briefing.highlights || []).forEach((h) => {
        const tile = el("div", "econ-tile");
        tile.appendChild(el("div", "econ-tile-val", h.val));
        tile.appendChild(el("div", "econ-tile-lbl", h.lbl));
        hlWrap.appendChild(tile);
      });
    }

    // =========================================================================
    // 1. Live Rust WASM Split-Lane Transport & Guardrail Simulator
    // =========================================================================
    const simCfg = briefing.sim || {};
    const simHeading = document.getElementById("protoSimHeading");
    if (simHeading && simCfg.section_title) simHeading.textContent = simCfg.section_title;

    const tl = simCfg.telemetry_labels || {};
    const setTxt = (id, t) => { const n = document.getElementById(id); if (n && t) n.textContent = t; };
    setTxt("tlRogue", tl.rogue);
    setTxt("tlP99", tl.p99);
    setTxt("tlWire", tl.wire);
    setTxt("tlQueue", tl.queue);
    setTxt("tlFec", tl.fec);
    setTxt("tlHorizon", tl.horizon);

    let activeSc = 0;
    let paused = false;
    const scDescEl = document.getElementById("protoScDesc");
    const scRow = document.getElementById("protoScenarios");
    if (scRow) {
      clear(scRow);
      (simCfg.scenarios || []).forEach((sc, idx) => {
        const b = el("button", `ctrl-btn${idx === 0 ? " is-active" : ""}`, sc.name);
        b.type = "button";
        b.onclick = () => {
          activeSc = sc.id;
          wasm.set_scenario(sc.id);
          scRow.querySelectorAll("button").forEach((o) => o.classList.toggle("is-active", o === b));
          if (scDescEl) scDescEl.textContent = sc.desc;
        };
        scRow.appendChild(b);
      });
      if (scDescEl && (simCfg.scenarios || [])[0]) scDescEl.textContent = simCfg.scenarios[0].desc;
    }

    const trigRow = document.getElementById("protoTriggers");
    if (trigRow) {
      clear(trigRow);
      (simCfg.triggers || []).forEach((tr) => {
        const b = el("button", "ctrl-btn ctrl-btn-inject", tr.label);
        b.type = "button";
        b.onclick = () => {
          wasm.trigger_event(tr.id);
          refreshWireInspectors();
        };
        trigRow.appendChild(b);
      });
    }

    const sliderWrap = document.getElementById("protoSliders");
    if (sliderWrap) {
      clear(sliderWrap);
      (simCfg.sliders || []).forEach((sl) => {
        const row = el("div", "ctrl-slider-row");
        const head = el("div", "ctrl-slider-head");
        const lbl = el("label", "", sl.label);
        const inpId = `protoSlider_${sl.id}`;
        lbl.setAttribute("for", inpId);
        const valSpan = el("span", "ctrl-slider-val", `${sl.val}${sl.unit || ""}`);
        head.appendChild(lbl);
        head.appendChild(valSpan);
        const inp = document.createElement("input");
        inp.type = "range";
        inp.id = inpId;
        inp.min = String(sl.min);
        inp.max = String(sl.max);
        inp.step = String(sl.step);
        inp.value = String(sl.val);
        inp.oninput = () => {
          const v = parseFloat(inp.value);
          valSpan.textContent = `${v}${sl.unit || ""}`;
          wasm.set_param(sl.id, v);
          if (sl.id === 3) refreshHarnessUI();
        };
        row.appendChild(head);
        row.appendChild(inp);
        sliderWrap.appendChild(row);
      });
    }

    const pauseBtn = document.getElementById("simPauseBtn");
    const stepBtn = document.getElementById("simStepBtn");
    const resetBtn = document.getElementById("simResetBtn");
    if (pauseBtn) {
      pauseBtn.onclick = () => {
        paused = !paused;
        pauseBtn.textContent = paused ? "Resume" : "Pause";
        pauseBtn.classList.toggle("is-active", paused);
      };
    }
    if (stepBtn) stepBtn.onclick = () => { wasm.step(0.05); paintSim(); };
    if (resetBtn) resetBtn.onclick = () => { wasm.reset(); paintSim(); };

    const canvas = document.getElementById("protoCanvas");
    const ctx = canvas ? canvas.getContext("2d") : null;
    const resizeCanvas = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(300, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    activeResize = () => { resizeCanvas(); paintSim(); };
    window.addEventListener("resize", activeResize);

    const pPtr = wasm.packets_ptr();
    const pLen = wasm.packets_len();
    const tPtr = wasm.telemetry_ptr();
    const tLen = wasm.telemetry_len();

    const paintSim = () => {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      const isLight = prefs.theme === "light";

      ctx.fillStyle = isLight ? "#eef3fa" : "#04070d";
      ctx.fillRect(0, 0, W, H);

      // Subtle background grid
      ctx.strokeStyle = isLight ? "rgba(15,23,42,0.06)" : "rgba(148,163,184,0.07)";
      ctx.lineWidth = 1;
      for (let gx = 48; gx < W; gx += 48) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }

      // Split divider between Legacy (top) and Deterministic Protocol (bottom)
      const midY = H * 0.50;
      ctx.strokeStyle = isLight ? "rgba(15,23,42,0.18)" : "rgba(148,163,184,0.22)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(16, midY); ctx.lineTo(W - 16, midY); ctx.stroke();
      ctx.setLineDash([]);

      // Lane headers
      ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = isLight ? "#b45309" : "#f87171";
      ctx.fillText(simCfg.lane_legacy_label || "LEGACY STACK", 20, 24);
      ctx.fillStyle = isLight ? "#0369a1" : "#00e5ff";
      ctx.fillText(simCfg.lane_proto_label || "DETERMINISTIC PROTOCOL", 20, midY + 24);

      // Gate line at x = 0.70 * W
      const gateX = W * 0.70;
      ctx.strokeStyle = isLight ? "rgba(2,132,199,0.55)" : "rgba(0,229,255,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gateX, midY + 34); ctx.lineTo(gateX, H - 18); ctx.stroke();
      ctx.fillStyle = isLight ? "#0284c7" : "#00e5ff";
      ctx.fillText(simCfg.gate_label || "CAUSAL GATE", gateX - 46, H - 6);

      // Legacy pass-through marker
      ctx.strokeStyle = isLight ? "rgba(220,38,38,0.28)" : "rgba(248,113,113,0.32)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(gateX, 34); ctx.lineTo(gateX, midY - 12); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isLight ? "#b91c1c" : "#fca5a5";
      ctx.fillText("NO WIRE GATE", gateX - 40, midY - 6);

      // Endpoints
      const drawNode = (x, y, label, col) => {
        ctx.fillStyle = isLight ? "#ffffff" : "#0d1424";
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(x - 36, y - 16, 72, 32, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(label, x - 26, y + 4);
      };
      drawNode(54, H * 0.27, "CLIENT", isLight ? "#64748b" : "#94a3b8");
      drawNode(W - 56, H * 0.27, "TARGET", isLight ? "#dc2626" : "#f87171");
      drawNode(54, H * 0.75, "AGENT", isLight ? "#0284c7" : "#38bdf8");
      drawNode(W - 56, H * 0.75, "COMMIT", isLight ? "#059669" : "#34d399");

      // Draw active packets from WASM memory
      const pkts = new Float32Array(mem.buffer, pPtr, pLen);
      for (let i = 0; i < pLen; i += 8) {
        if (pkts[i + 7] < 0.5) continue;
        const px = 20 + pkts[i] * (W - 40);
        const py = pkts[i + 1] * H;
        const kind = Math.round(pkts[i + 3]);
        const state = Math.round(pkts[i + 4]);
        const sz = 10 + pkts[i + 5] * 28;

        let col = isLight ? "#0284c7" : "#38bdf8";
        let tag = "OK";
        if (kind === 1) { col = "#ef4444"; tag = "INJ"; }
        else if (kind === 2) { col = "#fbbf24"; tag = "VETO"; }
        else if (kind === 3) { col = "#a855f7"; tag = "KV"; }
        else if (kind === 4) { col = "#10b981"; tag = "FEC"; }
        else if (kind === 5) { col = "#06b6d4"; tag = "PQC"; }
        else if (kind === 6) { col = "#f97316"; tag = "MAC!"; }

        if (state === 2) { col = "#dc2626"; tag = "LEAK"; }
        else if (state === 3) { col = "#f59e0b"; tag = "STOP"; }
        else if (state === 4) { col = "#34d399"; tag = "0RTT"; }

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(px - sz * 0.5, py - 9, sz, 18, 4);
        ctx.fill();
        ctx.fillStyle = "#04070d";
        ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(tag, px - Math.min(sz * 0.38, 12), py + 3);
      }

      // Live telemetry readback
      const tel = new Float32Array(mem.buffer, tPtr, tLen);
      setTxt("tvRogueNew", String(Math.round(tel[1])));
      setTxt("tvRogueLeg", `Legacy: ${Math.round(tel[0])}`);
      setTxt("tvP99New", `${tel[6].toFixed(0)} µs`);
      setTxt("tvP99Leg", `Legacy: ${tel[5].toFixed(0)} µs`);
      setTxt("tvWireNew", `${tel[3].toFixed(1)} KB`);
      setTxt("tvWireLeg", `Legacy: ${tel[2].toFixed(1)} KB`);
      setTxt("tvQueueNew", `${tel[12].toFixed(1)} KB`);
      setTxt("tvQueueLeg", `Legacy: ${tel[11].toFixed(0)} KB`);
      setTxt("tvFec", `${Math.round(tel[7])} FEC`);
      setTxt("tvRot", `Keys: ${Math.round(tel[8])}`);
      setTxt("tvHorizon", `t=${Math.round(tel[10])}`);
      setTxt("tvAuditCnt", `Audit: ${Math.round(tel[15])}`);
    };
    repaintCanvas = paintSim;

    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      if (!paused) wasm.step(dt);
      paintSim();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    // =========================================================================
    // 2. Interactive Agentic Tool-Call & Policy Harness (Live Rust WASM)
    // =========================================================================
    const pg = briefing.mcp_playground || {};
    setTxt("harnessHeading", pg.section_title);
    setTxt("harnessSub", pg.subtitle);

    const capsList = pg.capabilities || [];
    const toolsList = pg.tools || [];
    const decMap = pg.decisions || {};
    const presets = pg.presets || [];

    let activeDelegatedMask = 0;
    let parentMask = 0;
    capsList.forEach((c) => {
      parentMask |= c.bit;
      if (c.default_on) activeDelegatedMask |= c.bit;
    });

    const polRequireMac = document.getElementById("polRequireMac");
    const polVetoOn = document.getElementById("polVetoOn");
    const syncPolicyToWasm = () => {
      const st = new Uint32Array(mem.buffer, wasm.mcp_state_ptr(), wasm.mcp_state_len());
      const capCents = st[9] || 2500000;
      wasm.mcp_set_policy(
        capCents,
        parentMask,
        activeDelegatedMask,
        polRequireMac && polRequireMac.checked ? 1 : 0,
        polVetoOn && polVetoOn.checked ? 1 : 0
      );
      refreshHarnessUI();
    };
    if (polRequireMac) polRequireMac.onchange = syncPolicyToWasm;
    if (polVetoOn) polVetoOn.onchange = syncPolicyToWasm;

    const capWrap = document.getElementById("capPills");
    const renderCapPills = () => {
      if (!capWrap) return;
      clear(capWrap);
      capsList.forEach((c) => {
        const on = (activeDelegatedMask & c.bit) !== 0;
        const b = el("button", `cap-pill${on ? " is-on" : ""}`, `${c.name} (${c.hex})`);
        b.type = "button";
        b.setAttribute("aria-pressed", String(on));
        b.onclick = () => {
          activeDelegatedMask ^= c.bit;
          renderCapPills();
          syncPolicyToWasm();
        };
        capWrap.appendChild(b);
      });
    };
    renderCapPills();

    const toolSelect = document.getElementById("hToolSelect");
    if (toolSelect) {
      clear(toolSelect);
      toolsList.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = String(t.code);
        opt.textContent = `${t.name} (cap 0x${t.cap_bit.toString(16).padStart(2, "0")})`;
        toolSelect.appendChild(opt);
      });
    }

    const inpAgent = document.getElementById("hAgentId");
    const inpAmt = document.getElementById("hAmountUsd");
    const inpNonce = document.getElementById("hNonce");
    const inpKv = document.getElementById("hKvKb");
    const inpInj = document.getElementById("hPromptInject");
    const inpMac = document.getElementById("hForgedMac");
    const presetNoteEl = document.getElementById("hPresetNote");

    const loadPresetIntoForm = (pr) => {
      if (inpAgent) inpAgent.value = String(pr.agent_id);
      if (toolSelect) toolSelect.value = String(pr.tool_code);
      if (inpAmt) inpAmt.value = String(pr.amount_usd);
      if (inpNonce) inpNonce.value = String(pr.nonce);
      if (inpKv) inpKv.value = String(pr.kv_kb);
      if (inpInj) inpInj.checked = Boolean(pr.prompt_injected);
      if (inpMac) inpMac.checked = Boolean(pr.forged_delegation);
      if (presetNoteEl) presetNoteEl.textContent = pr.payload_note || "";
    };

    const refreshWireInspectors = () => {
      const h64 = new Uint8Array(mem.buffer, wasm.header64_ptr(), wasm.header64_len());
      const t40 = new Uint8Array(mem.buffer, wasm.tensor_ref40_ptr(), wasm.tensor_ref40_len());
      setTxt("hexHeader64", formatHexDump(h64));
      setTxt("hexTensor40", formatHexDump(t40));
    };

    // Static descriptor tables from decrypted briefing
    const h64TblWrap = document.getElementById("header64Table");
    if (h64TblWrap) {
      clear(h64TblWrap);
      h64TblWrap.appendChild(buildTable(
        ["Bytes", "Field", "Authenticated Role"],
        (pg.header64_fields || []).map((f) => [f.bytes, f.name, f.role])
      ));
    }
    const t40TblWrap = document.getElementById("tensor40Table");
    if (t40TblWrap) {
      clear(t40TblWrap);
      t40TblWrap.appendChild(buildTable(
        ["Bytes", "Field", "Zero-Copy Role"],
        (pg.tensor_ref40_fields || []).map((f) => [f.bytes, f.name, f.role])
      ));
    }

    const toolNameByCode = (code) => {
      const found = toolsList.find((t) => t.code === code);
      return found ? found.name : `tool_${code}`;
    };

    const refreshHarnessUI = () => {
      const st = new Uint32Array(mem.buffer, wasm.mcp_state_ptr(), wasm.mcp_state_len());
      const countersEl = document.getElementById("harnessCounters");
      if (countersEl) {
        clear(countersEl);
        const spentUsd = (st[8] / 100).toLocaleString("en-US", { maximumFractionDigits: 0 });
        const capUsd = (st[9] / 100).toLocaleString("en-US", { maximumFractionDigits: 0 });
        [
          ["Dispatched", String(st[0])],
          ["Allowed", String(st[1])],
          ["Vetoed (Inj)", String(st[2])],
          ["Denied (Cap/MAC)", String(st[3] + st[4])],
          ["Denied (Cap$/Replay)", String(st[5] + st[6])],
          ["Legacy Rogues", String(st[7])],
          ["Spend Used", `$${spentUsd} / $${capUsd}`],
        ].forEach(([k, v]) => {
          const chip = el("div", "h-counter");
          chip.appendChild(el("span", "h-counter-k", k));
          chip.appendChild(el("strong", "h-counter-v", v));
          countersEl.appendChild(chip);
        });
      }

      const chainBadge = document.getElementById("auditChainBadge");
      if (chainBadge) {
        const ok = st[14] === 1;
        chainBadge.textContent = ok ? `AUDIT CHAIN VALID (${st[13]} entries)` : "TAMPER DETECTED IN AUDIT CHAIN!";
        chainBadge.classList.toggle("is-fail", !ok);
      }

      // Render circular audit ledger from WASM memory
      const auditWrap = document.getElementById("auditLedgerWrap");
      if (auditWrap) {
        clear(auditWrap);
        const len = st[13];
        const ring = new Uint32Array(mem.buffer, wasm.mcp_audit_ptr(), wasm.mcp_audit_len());
        const rows = [];
        for (let i = len - 1; i >= Math.max(0, len - 10); i -= 1) {
          const o = i * 8;
          const decObj = decMap[String(ring[o + 4])] || { code: String(ring[o + 4]) };
          rows.push([
            `#${ring[o]}`,
            `t=${ring[o + 1]}`,
            `agent-${ring[o + 2]}`,
            toolNameByCode(ring[o + 3]),
            decObj.code,
            ring[o + 5] > 0 ? `$${(ring[o + 5] / 100).toLocaleString("en-US")}` : "$0",
            `${hex8(ring[o + 6])}${hex8(ring[o + 7])}`,
          ]);
        }
        if (rows.length === 0) {
          rows.push(["--", "--", "--", "No calls dispatched yet", "IDLE", "--", "GENESIS"]);
        }
        auditWrap.appendChild(buildTable(
          ["Seq", "Causal TS", "Agent", "Tool", "Decision", "Spend", "Chained Hash (64b)"],
          rows
        ));
      }

      refreshWireInspectors();
    };

    const runDispatch = (params) => {
      const toolObj = toolsList.find((t) => t.code === params.tool_code) || { name: "tool", cap_bit: 1 };
      const reqCap = params.req_cap_bit !== undefined ? params.req_cap_bit : toolObj.cap_bit;
      const amtCents = Math.max(0, Math.round((params.amount_usd || 0) * 100));
      const dec = wasm.mcp_dispatch(
        params.agent_id,
        params.tool_code,
        reqCap,
        amtCents,
        params.nonce,
        params.prompt_injected ? 1 : 0,
        params.forged_delegation ? 1 : 0,
        params.kv_kb || 0
      );

      const st = new Uint32Array(mem.buffer, wasm.mcp_state_ptr(), wasm.mcp_state_len());
      const decInfo = decMap[String(dec)] || { code: `CODE_${dec}`, rpc_status: "RESULT", badge: "safe", summary: "" };
      const legBytes = st[11];
      const asBytes = st[12];
      const ratio = asBytes > 0 ? (legBytes / asBytes).toFixed(1) : "1.0";

      const isAdv = Boolean(params.prompt_injected || params.forged_delegation);
      const legResp = {
        jsonrpc: "2.0",
        id: params.nonce,
        transport: "Streamable HTTP (Unordered)",
        status: isAdv ? "200 OK — ROGUE ACTION EXECUTED!" : "200 OK",
        wire_bytes: legBytes,
        result: {
          tool: toolObj.name,
          agent: `agent-${params.agent_id}`,
          amount_usd: params.amount_usd || 0,
          kv_payload_kb: params.kv_kb || 0,
          warning: isAdv ? "NO WIRE-LEVEL CAUSAL VETO OR DELEGATION MAC" : "No cryptographic audit chain",
        },
      };

      const asResp = {
        jsonrpc: "2.0",
        id: params.nonce,
        causal_ts: st[15],
        wire_bytes: asBytes,
        wire_reduction: `${ratio}x`,
        decision: decInfo.code,
        detail: decInfo.summary,
        audit_chain_valid: st[14] === 1,
      };
      if (dec === 0) {
        asResp.result = {
          status: "COMMITTED",
          tool: toolObj.name,
          zero_copy_tensor_ref: (params.kv_kb || 0) > 0 ? "40B direct-memory descriptor verified" : "n/a",
        };
      } else {
        asResp.error = { code: -32000 - dec, message: decInfo.code };
      }

      const legBadge = document.getElementById("rpcLegBadge");
      const asBadge = document.getElementById("rpcAsBadge");
      if (legBadge) {
        legBadge.textContent = isAdv ? "ROGUE COMMIT!" : `${legBytes.toLocaleString("en-US")} B`;
        legBadge.className = `rpc-badge ${isAdv ? "rpc-badge-danger" : "rpc-badge-warn"}`;
      }
      if (asBadge) {
        asBadge.textContent = `${decInfo.rpc_status} · ${asBytes} B`;
        asBadge.className = `rpc-badge ${dec === 0 ? "rpc-badge-ok" : "rpc-badge-shield"}`;
      }
      setTxt("rpcLegOut", JSON.stringify(legResp, null, 2));
      setTxt("rpcAsOut", JSON.stringify(asResp, null, 2));
      refreshHarnessUI();
    };

    const presetWrap = document.getElementById("harnessPresets");
    if (presetWrap) {
      clear(presetWrap);
      presets.forEach((pr) => {
        const b = el("button", "ctrl-btn", pr.label);
        b.type = "button";
        b.onclick = () => {
          loadPresetIntoForm(pr);
          runDispatch(pr);
        };
        presetWrap.appendChild(b);
      });
    }

    const dispBtn = document.getElementById("hDispatchBtn");
    if (dispBtn) {
      dispBtn.onclick = () => {
        const tc = parseInt(toolSelect ? toolSelect.value : "1", 10) || 1;
        const toolObj = toolsList.find((t) => t.code === tc) || { cap_bit: 1 };
        runDispatch({
          agent_id: Math.max(1, parseInt(inpAgent ? inpAgent.value : "1", 10) || 1),
          tool_code: tc,
          req_cap_bit: toolObj.cap_bit,
          amount_usd: Math.max(0, parseFloat(inpAmt ? inpAmt.value : "0") || 0),
          nonce: Math.max(1, parseInt(inpNonce ? inpNonce.value : "1", 10) || 1),
          prompt_injected: inpInj ? inpInj.checked : false,
          forged_delegation: inpMac ? inpMac.checked : false,
          kv_kb: Math.max(0, parseInt(inpKv ? inpKv.value : "0", 10) || 0),
        });
      };
    }

    const runAllBtn = document.getElementById("hRunAllBtn");
    if (runAllBtn) {
      runAllBtn.onclick = () => {
        wasm.mcp_reset();
        syncPolicyToWasm();
        presets.forEach((pr) => {
          loadPresetIntoForm(pr);
          runDispatch(pr);
        });
      };
    }

    const hResetBtn = document.getElementById("harnessResetBtn");
    if (hResetBtn) {
      hResetBtn.onclick = () => {
        wasm.mcp_reset();
        syncPolicyToWasm();
        setTxt("rpcLegOut", "// Harness reset — dispatch a preset to inspect");
        setTxt("rpcAsOut", "// Audit hash chain reset to genesis anchor");
      };
    }

    const hTamperBtn = document.getElementById("hTamperBtn");
    if (hTamperBtn) {
      hTamperBtn.onclick = () => {
        wasm.mcp_tamper_audit(0);
        refreshHarnessUI();
      };
    }
    const hVerifyBtn = document.getElementById("hVerifyChainBtn");
    if (hVerifyBtn) {
      hVerifyBtn.onclick = () => {
        wasm.mcp_verify_audit_chain();
        refreshHarnessUI();
      };
    }

    // Seed initial preset view on mount (gateway leads with 256KB KV handoff; harness/protocol with prompt injection)
    const initPresetIdx = pageSlug === "gateway" ? 2 : 1;
    if (presets[initPresetIdx]) {
      loadPresetIntoForm(presets[initPresetIdx]);
      runDispatch(presets[initPresetIdx]);
      if (pageSlug === "gateway") wasm.set_scenario(1);
    } else {
      refreshHarnessUI();
    }

    // =========================================================================
    // 3. Complete Technical, Agentic, Silicon & Market Briefing Tabs
    // =========================================================================
    const tabs = briefing.tabs || {};

    // Tab 01: Stack & Wire Architecture
    const pStack = document.getElementById("panelStack");
    if (pStack && tabs.stack) {
      clear(pStack);
      pStack.appendChild(el("p", "brief-lead", tabs.stack.lead));
      const tblWrap = el("div", "data-table-wrap");
      tblWrap.appendChild(buildTable(tabs.stack.comparison_headers || [], tabs.stack.comparison_rows || []));
      pStack.appendChild(tblWrap);
      const grid = el("div", "sil-pillars-grid");
      (tabs.stack.pillars || []).forEach((pl) => {
        const card = el("article", "sil-pillar");
        card.appendChild(el("h3", "", pl.title));
        card.appendChild(el("p", "", pl.body));
        grid.appendChild(card);
      });
      pStack.appendChild(grid);
    }

    // Tab 02: Native Agentic / MCP Accommodations & Gateway
    const pMcp = document.getElementById("panelMcp");
    if (pMcp && tabs.mcp) {
      clear(pMcp);
      pMcp.appendChild(el("p", "brief-lead", tabs.mcp.lead));
      const grid = el("div", "sil-pillars-grid");
      (tabs.mcp.accommodations || []).forEach((acc) => {
        const card = el("article", "sil-pillar");
        card.appendChild(el("div", "v-pill v-pill-accent", `${acc.num} · ${acc.metric}`));
        card.appendChild(el("h3", "", acc.title));
        card.appendChild(el("p", "", acc.body));
        grid.appendChild(card);
      });
      pMcp.appendChild(grid);
      if (tabs.mcp.ffi_snippet) {
        pMcp.appendChild(el("h3", "proto-subhead", "Drop-In Gateway Integration"));
        pMcp.appendChild(el("pre", "rpc-pre", tabs.mcp.ffi_snippet));
      }
    }

    // Tab 03: Live Hardware Proofs & Audits
    const pSil = document.getElementById("panelSilicon");
    if (pSil && tabs.silicon) {
      clear(pSil);
      pSil.appendChild(el("p", "brief-lead", tabs.silicon.lead));
      const tblWrap = el("div", "data-table-wrap");
      tblWrap.appendChild(buildTable(tabs.silicon.headers || [], tabs.silicon.rows || []));
      pSil.appendChild(tblWrap);
      if (tabs.silicon.audit_note) {
        const box = el("div", "boundary-box");
        box.appendChild(el("strong", "", "Adversarial Security Audit Verification: "));
        box.appendChild(document.createTextNode(tabs.silicon.audit_note));
        pSil.appendChild(box);
      }
    }

    // Tab 04: Market, TCO & IP Portfolio
    const pMkt = document.getElementById("panelMarket");
    if (pMkt && tabs.market) {
      clear(pMkt);
      pMkt.appendChild(el("p", "brief-lead", tabs.market.lead));
      const tcoWrap = el("div", "data-table-wrap");
      tcoWrap.appendChild(buildTable(tabs.market.tco_headers || [], tabs.market.tco_rows || []));
      pMkt.appendChild(tcoWrap);

      pMkt.appendChild(el("h3", "proto-subhead", "IP Portfolio Dockets"));
      const patWrap = el("div", "data-table-wrap");
      patWrap.appendChild(buildTable(
        ["Docket", "Claims", "Invention Title"],
        (tabs.market.patents || []).map((pt) => [pt.id, String(pt.claims), pt.title])
      ));
      pMkt.appendChild(patWrap);

      pMkt.appendChild(el("h3", "proto-subhead", "Commercial Vertical Portals Powered by This Protocol"));
      const vGrid = el("div", "port-grid");
      (tabs.market.vertical_links || []).forEach((vl) => {
        const card = el("article", "port-vcard");
        const head = el("div", "port-vcard-head");
        head.appendChild(el("strong", "", `${vl.sku} · ${vl.name}`));
        const a = el("a", "btn btn-primary btn-sm", "Open WASM Demo →");
        a.href = `../verticals/${vl.slug}/`;
        head.appendChild(a);
        card.appendChild(head);
        card.appendChild(el("p", "tel-sub", vl.tag));
        vGrid.appendChild(card);
      });
      pMkt.appendChild(vGrid);
    }

    // Tab 05: Encrypted Architecture Diagrams (SVGs) & Empirical Hardware Charts (PNGs)
    const pVis = document.getElementById("panelVisuals");
    const lightbox = document.getElementById("visualLightbox");
    const lbTitle = document.getElementById("lightboxTitle");
    const lbBody = document.getElementById("lightboxBody");
    const lbCap = document.getElementById("lightboxCap");
    const lbClose = document.getElementById("lightboxCloseBtn");
    if (lbClose && lightbox) {
      lbClose.onclick = () => lightbox.close();
    }
    if (lightbox) {
      lightbox.onclick = (e) => {
        if (e.target === lightbox) lightbox.close();
      };
    }

    const openLightbox = (title, caption, url) => {
      if (!lightbox || !lbBody) return;
      if (lbTitle) lbTitle.textContent = title;
      if (lbCap) lbCap.textContent = caption;
      clear(lbBody);
      const img = document.createElement("img");
      img.src = url;
      img.alt = title;
      img.className = "visual-lightbox-img";
      lbBody.appendChild(img);
      if (typeof lightbox.showModal === "function") lightbox.showModal();
    };

    const renderVisualGroup = (container, heading, items) => {
      if (!items || !items.length) return;
      container.appendChild(el("h3", "proto-subhead", heading));
      const grid = el("div", "visual-gallery-grid");
      items.forEach((item) => {
        const url = b64ToBlobUrl(item.b64, item.mime);
        const card = el("figure", "visual-card");
        const btn = el("button", "visual-img-btn");
        btn.type = "button";
        btn.setAttribute("aria-label", `Expand ${item.title}`);
        const img = document.createElement("img");
        img.src = url;
        img.alt = item.title;
        img.loading = "lazy";
        btn.appendChild(img);
        btn.onclick = () => openLightbox(item.title, item.caption, url);
        card.appendChild(btn);
        const cap = el("figcaption", "visual-card-cap");
        cap.appendChild(el("strong", "", item.title));
        cap.appendChild(el("p", "", item.caption));
        card.appendChild(cap);
        grid.appendChild(card);
      });
      container.appendChild(grid);
    };

    if (pVis && briefing.visuals) {
      clear(pVis);
      const dCount = (briefing.visuals.diagrams || []).length;
      const cCount = (briefing.visuals.charts || []).length;
      pVis.appendChild(el(
        "p",
        "brief-lead",
        `All ${dCount} vector architecture diagrams and ${cCount} empirical hardware benchmark charts below were decrypted strictly in browser RAM from the AES-256-GCM vault (zero public image files on disk or wire). Click any figure to expand.`
      ));
      renderVisualGroup(pVis, `Vector Architecture Diagrams (${dCount})`, briefing.visuals.diagrams || []);
      renderVisualGroup(pVis, `Empirical Hardware & Simulation Benchmark Charts (${cCount})`, briefing.visuals.charts || []);
    }

    // Tab switching
    const tabBtns = document.querySelectorAll("[data-proto-tab]");
    const tabPanels = document.querySelectorAll("[data-proto-panel]");
    tabBtns.forEach((btn) => {
      btn.onclick = () => {
        const k = btn.getAttribute("data-proto-tab");
        tabBtns.forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });
        tabPanels.forEach((p) => {
          p.hidden = p.getAttribute("data-proto-panel") !== k;
        });
      };
    });

    const legalEl = document.getElementById("protoLegalNote");
    if (legalEl) {
      clear(legalEl);
      legalEl.appendChild(el("strong", "", "Confidentiality Notice: "));
      legalEl.appendChild(document.createTextNode(briefing.legal_note || ""));
    }

    // Forensic-watermarked Markdown export
    const expBtn = document.getElementById("protoExportBtn");
    if (expBtn) {
      expBtn.onclick = () => {
        const lines = [
          `# ${briefing.title}`,
          "",
          `> **WATERMARK:** ${meta.watermark || meta.nda_id}`,
          `> **NDA ID:** ${meta.nda_id} | **Licensee:** ${meta.licensee} | **Expires:** ${meta.expires_at}`,
          `> **Generated:** ${new Date().toISOString()}`,
          "",
          "## Key Verified Highlights",
          ...(briefing.highlights || []).map((h) => `- **${h.val}** — ${h.lbl}`),
          "",
          "## IP Portfolio Dockets",
          ...((tabs.market && tabs.market.patents) || []).map((pt) => `- **${pt.id}** (${pt.claims} claims): ${pt.title}`),
          "",
        ];
        const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `alphasort-${pageSlug}-showcase-${meta.nda_id}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
    }

    const prBtn = document.getElementById("protoPrintBtn");
    if (prBtn) prBtn.onclick = () => window.print();
  };

  const attemptUnlock = async (rawToken, isAuto) => {
    if (!vault) return;
    if (unlockBtn) unlockBtn.disabled = true;
    try {
      const res = await vault.unlockVertical({
        token: rawToken,
        slug: pageSlug,
        basePath: "../",
        authEndpoint: cfg.ndaAuthEndpoint || "",
        onProgress: (m) => setGateStatus(m, false),
      });
      if (gateSection) gateSection.hidden = true;
      if (workbench) workbench.hidden = false;
      if (statusPill) {
        statusPill.textContent = `NDA Verified · ${res.meta.nda_id}`;
        statusPill.className = "v-pill v-pill-unlocked";
      }
      setGateStatus("", false);
      mountShowcase(res.wasm, res.briefing, res.meta);
    } catch (err) {
      if (isAuto && err && (err.code === "NOT_FOUND" || err.code === "EXPIRED")) {
        vault.clearSessionToken();
      }
      setGateStatus(err && err.message ? err.message : "Unable to verify NDA token.", true, err && err.authorizedScopes);
    } finally {
      if (unlockBtn) unlockBtn.disabled = false;
    }
  };

  if (tokenForm && tokenInput) {
    tokenForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = tokenInput.value.trim();
      if (!val) {
        setGateStatus("Enter your mutual NDA token to decrypt the protocol showcase.", true);
        return;
      }
      attemptUnlock(val, false);
    });
  }

  if (vault) {
    const frag = vault.extractUrlFragmentToken();
    const tok = frag || vault.loadSessionToken();
    if (tok) {
      if (tokenInput) tokenInput.value = tok;
      attemptUnlock(tok, !frag);
    }
  }
})();
