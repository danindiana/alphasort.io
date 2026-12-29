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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }

  window.ALPHASORT_CMD = Object.freeze({ open: openPalette, close: closePalette });
})();
