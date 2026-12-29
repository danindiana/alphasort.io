/* alphasort — Universal Cross-Portal Global Command Palette (Cmd/Ctrl+K / Shift+Cmd+K)
 * Instant jump across all 14 verticals, 14 product stacks, /wiki/, /mcp-docs/,
 * /protocol/, /gateway/, /harness/, /verification/, color schemes, and Live Advisor.
 * Strict CSP & OPSEC compliant: zero innerHTML, zero inline styles, zero NDA terms.
 */
(() => {
  "use strict";

  const VERTICALS = [
    ["zeroghost", "01 · ZeroGhost", "Deterministic Equities & Derivatives Risk Gate"],
    ["vetowall", "02 · VetoWall", "Autonomous Multi-Agent Safety & Payment Firewall"],
    ["clearcausal", "03 · ClearCausal", "Deterministic Clearinghouse & Settlement Finality"],
    ["voltmesh", "04 · VoltMesh", "Substation Grid Protection & Microgrid Coordination"],
    ["neuropulse", "05 · NeuroPulse", "Event-Driven Neuromorphic Edge & Online Adaptation"],
    ["sparseflux", "06 · SparseFlux", "Sparse Event-Driven Radar, LiDAR & Sensor Fusion"],
    ["kineticveto", "07 · KineticVeto", "Hard Real-Time Robotics & Motion Control Interlock"],
    ["flowdeconflict", "08 · FlowDeconflict", "Autonomous Fleet, Port & Airspace Deconfliction"],
    ["gridguard", "09 · GridGuard", "High-Speed Line-Rate Telemetry & Network Guard"],
    ["slicecancel", "10 · SliceCancel", "5G/6G Deterministic Network Slicing & Preemption"],
    ["causalfabric", "11 · CausalFabric", "Multi-Tenant Spatial Accelerator Isolation"],
    ["agentguard", "12 · AgentGuard", "Governed Tool Authorization & Containment"],
    ["tensorlink", "13 · TensorLink", "Zero-Copy Multi-Agent Memory Handoff Fabric"],
    ["quantumwire", "14 · QuantumWire", "Post-Quantum Low-Latency Wire Security"],
  ];

  const computeBasePrefix = () => {
    const scripts = document.querySelectorAll("script[src]");
    for (let i = 0; i < scripts.length; i += 1) {
      const src = scripts[i].getAttribute("src") || "";
      const idx = src.indexOf("js/cmd-palette.js");
      if (idx !== -1) return src.slice(0, idx);
    }
    return "";
  };

  const makeEl = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const clearEl = (el) => {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  };

  const buildItems = (prefix) => {
    const items = [
      { id: "nav-home", group: "Core Portals", title: "alphasort Home", sub: "Institutional overview, Rust WASM Sandbox & 4 Product Families", href: `${prefix}index.html`, tags: "home landing index sandbox" },
      { id: "nav-verification", group: "Core Portals", title: "Public Verification Center", sub: "5-tier claim provenance registry & NDA vault threat model", href: `${prefix}verification/`, tags: "verification claims audit proof" },
      { id: "nav-wiki", group: "NDA Knowledge & Docs", title: "Encrypted Knowledge Wiki", sub: "Interactive Knowledge Graph, pathfinder & A–Z index (NDA vault)", href: `${prefix}wiki/`, tags: "wiki encyclopedia graph pathfinder backlinks" },
      { id: "nav-mcp-docs", group: "NDA Knowledge & Docs", title: "Protocol & Technical Docs Portal", sub: "Architecture diagrams, interactive benchmarks & specifications (NDA)", href: `${prefix}mcp-docs/`, tags: "docs technical architecture benchmarks" },
      { id: "nav-b2b-sim", group: "NDA Knowledge & Docs", title: "B2B Commissioning & Burn-In Simulator", sub: "Interactive 8-stage delivery, staging, commissioning & burn-in walkthroughs (14 verticals)", href: `${prefix}mcp-docs/#page=b2b-commissioning-lifecycle`, tags: "b2b sales commissioning burn-in deliverable playbook simulator" },
      { id: "nav-field-ops", group: "NDA Knowledge & Docs", title: "Field Operations GIS & Deal Simulator", sub: "Internal-scoped interactive territory map, 8-stage deal cycles & live CRM bridge", href: `${prefix}field-ops/`, tags: "map gis territory field ops crm sales simulator internal" },
      { id: "nav-dataroom", group: "NDA Knowledge & Docs", title: "Executive Portfolio Data Room", sub: "Full 14-vertical portfolio overview & sizing (NDA vault)", href: `${prefix}verticals/`, tags: "portfolio dataroom investor executive" },
      { id: "nav-protocol", group: "NDA Showcases", title: "Wire Protocol Showcase", sub: "Interactive transport & verification showcase (NDA vault)", href: `${prefix}protocol/`, tags: "protocol wire transport showcase" },
      { id: "nav-gateway", group: "NDA Showcases", title: "Agent Gateway Showcase", sub: "Wire-level guardrail preemption & memory handoff (NDA vault)", href: `${prefix}gateway/`, tags: "gateway agent guardrail" },
      { id: "nav-harness", group: "NDA Showcases", title: "Verification Harness Showcase", sub: "Interactive adversarial fault & audit chain verification (NDA vault)", href: `${prefix}harness/`, tags: "harness audit verification" },
      { id: "act-demo", group: "Quick Actions", title: "Start 15-Minute Live Demo Presenter Bar", sub: "Guided 6-stop investor & enterprise walkthrough with cue cards and countdown timer", action: () => startDemoPresenter(0), tags: "demo pitch presenter walkthrough investor tour 15 min" },
      { id: "act-print", group: "Quick Actions", title: "Print / Save Current Page as PDF", sub: "Boardroom print mode with clean typography & NDA watermark footer", action: () => window.print(), tags: "print pdf export boardroom" },
      {
        id: "act-advisor",
        group: "Quick Actions",
        title: "Open Live NDA Technical Advisor",
        sub: "Launch detachable AI solutions architect (when vault is unlocked)",
        action: () => {
          const fab = document.querySelector(".la-fab");
          if (fab) fab.click();
        },
        tags: "advisor chat ai assistant voice",
      },
    ];

    if (window.ALPHASORT_SCHEME && Array.isArray(window.ALPHASORT_SCHEME.schemes)) {
      window.ALPHASORT_SCHEME.schemes.forEach((s) => {
        items.push({
          id: `scheme-${s.id}`,
          group: "Color Schemes",
          title: `Theme: ${s.label} (${s.mode})`,
          sub: `Switch site-wide color palette to ${s.label}`,
          action: () => window.ALPHASORT_SCHEME.apply(s.id),
          tags: `theme color palette scheme ${s.id} ${s.mode} ${s.label}`,
        });
      });
    }

    VERTICALS.forEach(([slug, name, desc]) => {
      items.push({
        id: `v-${slug}`,
        group: "Vertical Demos (14)",
        title: `${name} — Interactive Demo`,
        sub: desc,
        href: `${prefix}verticals/${slug}/`,
        tags: `vertical demo wasm ${slug} ${name} ${desc}`,
      });
      items.push({
        id: `p-${slug}`,
        group: "Hardware Product Stacks (14)",
        title: `${name} — 11-Tier Product & Quote`,
        sub: "Single-card to rack-scale deployment tiers & throughput configurator",
        href: `${prefix}verticals/${slug}/products/`,
        tags: `product sku pricing hardware tier stack ${slug} ${name}`,
      });
    });

    return items;
  };

  let modal = null;
  let inputEl = null;
  let resultsEl = null;
  let allItems = [];
  let filtered = [];
  let selIdx = 0;

  const closePalette = () => {
    if (modal) modal.hidden = true;
  };

  const executeItem = (item) => {
    closePalette();
    if (!item) return;
    if (typeof item.action === "function") {
      item.action();
    } else if (item.href) {
      window.location.href = item.href;
    }
  };

  const renderResults = () => {
    clearEl(resultsEl);
    if (!filtered.length) {
      resultsEl.appendChild(makeEl("div", "as-cmd-empty", "No matching portals, verticals, or actions."));
      return;
    }
    filtered.forEach((item, idx) => {
      const btn = makeEl("button", `as-cmd-item${idx === selIdx ? " is-sel" : ""}`);
      btn.type = "button";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === selIdx));
      const top = makeEl("div", "as-cmd-item-top");
      top.appendChild(makeEl("span", "as-cmd-item-title", item.title));
      top.appendChild(makeEl("span", "as-cmd-item-group", item.group));
      btn.appendChild(top);
      btn.appendChild(makeEl("div", "as-cmd-item-sub", item.sub));
      btn.addEventListener("click", () => executeItem(item));
      resultsEl.appendChild(btn);
    });
  };

  const filterItems = (query) => {
    const q = String(query || "").trim().toLowerCase();
    if (!q) {
      filtered = allItems.slice(0, 14);
    } else {
      const parts = q.split(/\s+/).filter(Boolean);
      const scored = [];
      allItems.forEach((item) => {
        const hay = `${item.title} ${item.sub} ${item.group} ${item.tags}`.toLowerCase();
        if (!parts.every((p) => hay.includes(p))) return;
        let score = 0;
        if (item.title.toLowerCase().includes(q)) score += 10;
        if (item.group.toLowerCase().includes(q)) score += 4;
        if (item.sub.toLowerCase().includes(q)) score += 3;
        scored.push({ item, score });
      });
      scored.sort((a, b) => b.score - a.score);
      filtered = scored.slice(0, 18).map((x) => x.item);
    }
    selIdx = 0;
    renderResults();
  };

  const openPalette = () => {
    if (!modal) return;
    allItems = buildItems(computeBasePrefix());
    modal.hidden = false;
    inputEl.value = "";
    filterItems("");
    inputEl.focus();
  };

  const hasLocalUnlockedSearch = () => {
    const wWs = document.getElementById("wikiWorkspace");
    if (wWs && !wWs.hidden) return true;
    const dTrigger = document.getElementById("docSearchTrigger");
    if (dTrigger && !dTrigger.hidden) return true;
    return false;
  };

  const mount = () => {
    if (document.getElementById("asCmdPaletteModal")) return;

    const anchor = document.getElementById("schemeSwitcherBtn")
      ? document.getElementById("schemeSwitcherBtn").parentNode
      : document.getElementById("themeToggleBtn");
    if (anchor && anchor.parentNode && !document.getElementById("asCmdPaletteBtn")) {
      const btn = makeEl("button", "as-cmd-btn");
      btn.id = "asCmdPaletteBtn";
      btn.type = "button";
      btn.setAttribute("aria-label", "Open global portal switcher (Ctrl+K)");
      btn.title = "Quick Jump (Ctrl+K / Shift+Ctrl+K)";
      btn.appendChild(makeEl("span", "", "Jump"));
      btn.appendChild(makeEl("kbd", "as-cmd-kbd", "⌘K"));
      btn.addEventListener("click", openPalette);
      anchor.parentNode.insertBefore(btn, anchor);
    }

    modal = makeEl("div", "as-cmd-backdrop");
    modal.id = "asCmdPaletteModal";
    modal.hidden = true;

    const dialog = makeEl("div", "as-cmd-dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "alphasort Global Command Palette");

    const top = makeEl("div", "as-cmd-top");
    inputEl = document.createElement("input");
    inputEl.className = "as-cmd-input";
    inputEl.id = "asCmdPaletteInput";
    inputEl.type = "search";
    inputEl.autocomplete = "off";
    inputEl.spellcheck = false;
    inputEl.placeholder = "Jump to any vertical, product stack, wiki, docs, theme, or PDF print...";
    top.appendChild(inputEl);

    const closeBtn = makeEl("button", "as-cmd-close", "Esc");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", closePalette);
    top.appendChild(closeBtn);
    dialog.appendChild(top);

    resultsEl = makeEl("div", "as-cmd-results");
    resultsEl.id = "asCmdPaletteResults";
    resultsEl.setAttribute("role", "listbox");
    dialog.appendChild(resultsEl);

    const foot = makeEl("div", "as-cmd-foot", "↑↓ Navigate · Enter Open · Shift+⌘K Global Jump · Esc Close");
    dialog.appendChild(foot);

    modal.appendChild(dialog);
    document.body.appendChild(modal);

    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) closePalette();
    });

    inputEl.addEventListener("input", (ev) => filterItems(ev.target.value));
    inputEl.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        selIdx = Math.min(Math.max(0, filtered.length - 1), selIdx + 1);
        renderResults();
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        selIdx = Math.max(0, selIdx - 1);
        renderResults();
      } else if (ev.key === "Enter" && filtered[selIdx]) {
        ev.preventDefault();
        executeItem(filtered[selIdx]);
      } else if (ev.key === "Escape") {
        closePalette();
      }
    });

    document.addEventListener("keydown", (ev) => {
      const k = (ev.key || "").toLowerCase();
      if (k === "k" && (ev.metaKey || ev.ctrlKey)) {
        if (ev.shiftKey || !hasLocalUnlockedSearch()) {
          ev.preventDefault();
          if (modal.hidden) openPalette();
          else closePalette();
        }
      } else if (ev.key === "Escape" && modal && !modal.hidden) {
        closePalette();
      }
    });
  };

  /* ── Guided 15-Minute Live Demo Presenter Bar (Persisted Across Routes) ── */
  const DEMO_KEY = "alphasort_demo_presenter_v1";
  const DEMO_STOPS = [
    {
      num: "01",
      title: "Public Causal Sandbox",
      path: "index.html#sandbox",
      cue: "Click 'Inject Race Burst' to contrast unordered arrival-order leaks against zero-race deterministic coordination in local browser WASM.",
    },
    {
      num: "02",
      title: "VetoWall Interactive Demo",
      path: "verticals/vetowall/",
      cue: "Unlock once via Mutual NDA token (auto-persists across all portals) and trigger live line-rate threat preemption with zero collateral drops.",
    },
    {
      num: "03",
      title: "Interactive Benchmark Explorer & Protocol Docs",
      path: "mcp-docs/",
      cue: "Open the Benchmark Explorer tab to toggle Throughput, DMA, and Thermal datasets plus Log10/Linear scale and verified architecture diagrams.",
    },
    {
      num: "04",
      title: "Encrypted Knowledge Graph & Pathfinder",
      path: "wiki/#graph",
      cue: "Trace shortest-path links across core theory papers, technical proofs, verticals, and confidential IP disclosures in the 107-article graph.",
    },
    {
      num: "05",
      title: "14-Vertical B2B Commissioning Simulator",
      path: "mcp-docs/#page=b2b-commissioning-lifecycle",
      cue: "Switch between Push, Pull, and Hybrid motions to show buyers the zero-outage 8-stage path from offline replay through 90-day shadow burn-in.",
    },
    {
      num: "06",
      title: "Executive Data Room & Instant Vault Wipe",
      path: "verticals/",
      cue: "Review 36-month multi-vertical unit economics, then click 'Lock Vault' to demonstrate instant zero-trace browser memory wipe.",
    },
  ];

  let demoBar = null;
  let demoTimerId = null;

  const readDemoState = () => {
    try {
      const raw = window.sessionStorage.getItem(DEMO_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj && obj.active ? obj : null;
    } catch (_e) {
      return null;
    }
  };

  const writeDemoState = (st) => {
    try {
      if (!st) window.sessionStorage.removeItem(DEMO_KEY);
      else window.sessionStorage.setItem(DEMO_KEY, JSON.stringify(st));
    } catch (_e) {}
  };

  const fmtCountdown = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  };

  const stopDemoPresenter = () => {
    if (demoTimerId) {
      clearInterval(demoTimerId);
      demoTimerId = null;
    }
    writeDemoState(null);
    if (demoBar) {
      demoBar.remove();
      demoBar = null;
    }
  };

  const renderDemoBar = () => {
    const st = readDemoState();
    if (!st) return;
    const prefix = computeBasePrefix();
    const idx = Math.max(0, Math.min(DEMO_STOPS.length - 1, Number(st.step) || 0));
    const stop = DEMO_STOPS[idx];

    if (!demoBar) {
      demoBar = makeEl("aside", "as-demo-bar");
      demoBar.id = "asDemoPresenterBar";
      demoBar.setAttribute("aria-label", "15-Minute Live Demo Presenter Bar");
      document.body.appendChild(demoBar);
    }
    clearEl(demoBar);

    const row = makeEl("div", "as-demo-row");
    const left = makeEl("div", "as-demo-left");
    left.appendChild(makeEl("span", "as-demo-badge", `LIVE DEMO ${stop.num} / 0${DEMO_STOPS.length}`));
    left.appendChild(makeEl("strong", "as-demo-title", stop.title));
    const timerEl = makeEl("span", "as-demo-timer", fmtCountdown(st.remainingSec !== undefined ? st.remainingSec : 900));
    timerEl.id = "asDemoTimerVal";
    left.appendChild(timerEl);
    row.appendChild(left);

    const ctrls = makeEl("div", "as-demo-ctrls");
    const prevBtn = makeEl("button", "as-demo-btn", "← Prev");
    prevBtn.type = "button";
    prevBtn.disabled = idx === 0;
    prevBtn.addEventListener("click", () => goDemoStep(idx - 1));

    const nextBtn = makeEl("button", "as-demo-btn is-primary", idx === DEMO_STOPS.length - 1 ? "Finish Tour" : "Next Stop →");
    nextBtn.type = "button";
    nextBtn.addEventListener("click", () => {
      if (idx === DEMO_STOPS.length - 1) stopDemoPresenter();
      else goDemoStep(idx + 1);
    });

    const cueToggle = makeEl("button", "as-demo-btn", st.hideCue ? "Show Cue" : "Hide Cue");
    cueToggle.type = "button";
    cueToggle.addEventListener("click", () => {
      const cur = readDemoState();
      if (!cur) return;
      cur.hideCue = !cur.hideCue;
      writeDemoState(cur);
      renderDemoBar();
    });

    const exitBtn = makeEl("button", "as-demo-btn", "✕");
    exitBtn.type = "button";
    exitBtn.title = "Exit Live Demo Presenter";
    exitBtn.setAttribute("aria-label", "Exit Live Demo Presenter");
    exitBtn.addEventListener("click", stopDemoPresenter);

    ctrls.appendChild(prevBtn);
    ctrls.appendChild(nextBtn);
    ctrls.appendChild(cueToggle);
    ctrls.appendChild(exitBtn);
    row.appendChild(ctrls);
    demoBar.appendChild(row);

    if (!st.hideCue) {
      demoBar.appendChild(makeEl("div", "as-demo-cue", `Cue: ${stop.cue}`));
    }

    if (!demoTimerId) {
      demoTimerId = setInterval(() => {
        const cur = readDemoState();
        if (!cur) {
          stopDemoPresenter();
          return;
        }
        const elapsed = Math.floor((Date.now() - (cur.startedAt || Date.now())) / 1000);
        const rem = Math.max(0, 900 - elapsed);
        const tNode = document.getElementById("asDemoTimerVal");
        if (tNode) tNode.textContent = fmtCountdown(rem);
      }, 1000);
    }

    // Ensure stop button exists when already on page but hash differs
    void prefix;
  };

  const goDemoStep = (nextIdx) => {
    const idx = Math.max(0, Math.min(DEMO_STOPS.length - 1, nextIdx));
    const prev = readDemoState();
    writeDemoState({
      active: true,
      step: idx,
      startedAt: (prev && prev.startedAt) || Date.now(),
      hideCue: Boolean(prev && prev.hideCue),
    });
    const prefix = computeBasePrefix();
    const targetHref = `${prefix}${DEMO_STOPS[idx].path}`;
    const targetUrl = new URL(targetHref, window.location.href);
    const normPath = (p) => String(p || "").replace(/\/index\.html$/i, "/");
    renderDemoBar();
    if (normPath(targetUrl.pathname) !== normPath(window.location.pathname)) {
      window.location.href = targetUrl.href;
    } else if (targetUrl.hash && targetUrl.hash !== window.location.hash) {
      window.location.hash = targetUrl.hash;
    }
  };

  const startDemoPresenter = (stepIdx = 0) => {
    writeDemoState({ active: true, step: stepIdx, startedAt: Date.now(), hideCue: false });
    goDemoStep(stepIdx);
  };

  const mountAll = () => {
    mount();
    if (readDemoState()) renderDemoBar();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountAll);
  } else {
    mountAll();
  }

  window.ALPHASORT_CMD = Object.freeze({ open: openPalette, close: closePalette });
  window.ALPHASORT_DEMO = Object.freeze({ start: startDemoPresenter, stop: stopDemoPresenter, next: goDemoStep });
})();
