/* alphasort — NDA-Authorized Vertical WebAssembly Workbench Controller
 * Zero inline styles, strict CSP compatible, 60 FPS Canvas renderer reading directly
 * from decrypted Rust no_std WebAssembly linear memory.
 */
(() => {
  "use strict";

  const VERTICAL_NAMES = Object.freeze({
    zeroghost: "01 · ZeroGhost",
    vetowall: "02 · VetoWall",
    clearcausal: "03 · ClearCausal",
    voltmesh: "04 · VoltMesh",
    neuropulse: "05 · NeuroPulse",
    sparseflux: "06 · SparseFlux",
    kineticveto: "07 · KineticVeto",
    flowdeconflict: "08 · FlowDeconflict",
    gridguard: "09 · GridGuard",
    slicecancel: "10 · SliceCancel",
    causalfabric: "11 · CausalFabric",
    agentguard: "12 · AgentGuard",
    tensorlink: "13 · TensorLink",
    quantumwire: "14 · QuantumWire"
  });

  const slug = document.body.getAttribute("data-vertical") || "";
  const cfg = window.ALPHASORT_CONFIG || {};
  const vault = window.ALPHASORT_VAULT;

  /* 1. Theme Sync (shared with landing page localStorage) */
  const STORAGE_KEY = "alphasort_field_prefs_v1";
  const rootEl = document.documentElement;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const themeToggleBtn = document.getElementById("themeToggleBtn");

  let prefs = { theme: "dark", speed: 0.7, hysteresis: 68, brightness: 42, paused: false };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      prefs = { ...prefs, ...parsed };
    }
  } catch (_err) {
    /* ignore */
  }

  let repaintSimOnce = null;

  const applyTheme = (theme) => {
    prefs.theme = theme === "light" ? "light" : "dark";
    rootEl.setAttribute("data-theme", prefs.theme);
    if (themeMeta) {
      themeMeta.setAttribute("content", prefs.theme === "light" ? "#f4f7fb" : "#05070b");
    }
    if (themeToggleBtn) {
      const isLight = prefs.theme === "light";
      themeToggleBtn.setAttribute("aria-pressed", String(isLight));
      themeToggleBtn.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_err) {
      /* ignore */
    }
    if (repaintSimOnce) repaintSimOnce();
  };

  applyTheme(prefs.theme);
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      applyTheme(prefs.theme === "light" ? "dark" : "light");
    });
  }

  /* 2. Mobile Navigation */
  const menuBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    navLinks.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        navLinks.classList.remove("is-open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* 3. Lightweight Background Ambient WASM Field (reuses public field.wasm) */
  const bgCanvas = document.getElementById("bgCanvas");
  const prefersReduced = Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  if (bgCanvas && typeof WebAssembly === "object" && !prefersReduced) {
    const bgCtx = bgCanvas.getContext("2d", { alpha: true });
    if (bgCtx) {
      fetch("../../assets/wasm/field.wasm?v=2.4.0")
        .then((r) => r.arrayBuffer())
        .then((b) => WebAssembly.instantiate(b, {}))
        .then((res) => {
          const fw = res.instance.exports;
          let bw = window.innerWidth;
          let bh = window.innerHeight;
          const fitBg = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            bw = window.innerWidth;
            bh = window.innerHeight;
            bgCanvas.width = Math.max(1, Math.floor(bw * dpr));
            bgCanvas.height = Math.max(1, Math.floor(bh * dpr));
            bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          };
          fitBg();
          fw.init(bw, bh, (Date.now() ^ 0x5f3759df) >>> 0);
          fw.set_spark_speed(0.55);
          fw.set_hysteresis(0.72);
          window.addEventListener("resize", () => {
            fitBg();
            fw.resize(bw, bh);
          }, { passive: true });
          const mem = fw.memory;
          const nOff = fw.nodes_ptr() >>> 2;
          const eOff = fw.edges_ptr() >>> 2;
          let last = performance.now();
          const drawBg = (ts) => {
            if (!document.hidden) {
              const dt = Math.min(0.05, Math.max(0.004, (ts - last) / 1000));
              last = ts;
              fw.step(dt);
              bgCtx.clearRect(0, 0, bw, bh);
              const f32 = new Float32Array(mem.buffer);
              const isLight = prefs.theme === "light";
              const edgeRgb = isLight ? "71, 85, 105" : "100, 148, 215";
              const nodeRgb = isLight ? "2, 132, 199" : "0, 229, 255";
              const eCount = fw.edges_len();
              const nCount = fw.node_count();
              bgCtx.globalAlpha = 0.32;
              for (let i = 0; i < eCount; i += 1) {
                const o = eOff + i * 5;
                const inten = f32[o + 4];
                if (inten < 0.05) continue;
                bgCtx.strokeStyle = `rgba(${edgeRgb}, ${(inten * 0.22).toFixed(3)})`;
                bgCtx.lineWidth = 0.8;
                bgCtx.beginPath();
                bgCtx.moveTo(f32[o], f32[o + 1]);
                bgCtx.lineTo(f32[o + 2], f32[o + 3]);
                bgCtx.stroke();
              }
              for (let i = 0; i < nCount; i += 1) {
                const o = nOff + i * 6;
                bgCtx.fillStyle = `rgba(${nodeRgb}, ${(0.22 + f32[o + 2] * 0.3).toFixed(3)})`;
                bgCtx.beginPath();
                bgCtx.arc(f32[o], f32[o + 1], 1.6, 0, Math.PI * 2);
                bgCtx.fill();
              }
              bgCtx.globalAlpha = 1;
            }
            window.requestAnimationFrame(drawBg);
          };
          window.requestAnimationFrame(drawBg);
        })
        .catch(() => { /* optional ambient backdrop */ });
    }
  }

  /* 4. DOM Helpers (Safe textContent-only node construction) */
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const clearChildren = (node) => {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  };

  /* 5. NDA Gate Elements */
  const gateSection = document.getElementById("ndaGateSection");
  const workbench = document.getElementById("ndaWorkbench");
  const statusPill = document.getElementById("ndaStatusPill");
  const tokenForm = document.getElementById("ndaTokenForm");
  const tokenInput = document.getElementById("ndaTokenInput");
  const tokenVisBtn = document.getElementById("tokenVisBtn");
  const unlockBtn = document.getElementById("ndaUnlockBtn");
  const gateStatus = document.getElementById("ndaGateStatus");
  const gateScopeLinks = document.getElementById("ndaScopeLinks");

  const setGateStatus = (msg, isError, authorizedScopes) => {
    if (!gateStatus) return;
    gateStatus.textContent = msg;
    gateStatus.classList.toggle("is-error", Boolean(isError));
    gateStatus.hidden = !msg;
    if (gateScopeLinks) {
      clearChildren(gateScopeLinks);
      if (Array.isArray(authorizedScopes) && authorizedScopes.length) {
        authorizedScopes.forEach((s) => {
          const isPort = s === "portfolio";
          const isSc = s === "protocol" || s === "gateway" || s === "harness" || s === "mcp-docs";
          const label = isPort ? "Open Data Room →" : isSc ? `Open ${s} →` : `Open ${VERTICAL_NAMES[s] || s} →`;
          const a = el("a", "v-switch-pill", label);
          a.href = isPort ? "../" : isSc ? `../../${s}/` : `../${s}/`;
          gateScopeLinks.appendChild(a);
        });
      }
    }
  };

  if (tokenVisBtn && tokenInput) {
    tokenVisBtn.addEventListener("click", () => {
      const hidden = tokenInput.type === "password";
      tokenInput.type = hidden ? "text" : "password";
      tokenVisBtn.textContent = hidden ? "Hide" : "Show";
      tokenVisBtn.setAttribute("aria-pressed", String(hidden));
    });
  }

  /* 6. Interactive WebAssembly Simulator State & Renderer */
  let simRafId = 0;
  let activeWasm = null;
  let activeBriefing = null;
  let activeMeta = null;
  let simPaused = false;
  let viewMode = "split"; // "split" | "alphasort" | "legacy"
  let activeResizeHandler = null;

  const stopSimulation = () => {
    if (simRafId) {
      window.cancelAnimationFrame(simRafId);
      simRafId = 0;
    }
    if (activeResizeHandler) {
      window.removeEventListener("resize", activeResizeHandler);
      activeResizeHandler = null;
    }
    activeWasm = null;
    activeBriefing = null;
    activeMeta = null;
    repaintSimOnce = null;
  };

  const lockAndPurge = () => {
    stopSimulation();
    if (vault) vault.clearSessionToken();
    if (workbench) workbench.hidden = true;
    if (gateSection) gateSection.hidden = false;
    if (statusPill) {
      statusPill.textContent = "NDA Token Required";
      statusPill.className = "v-pill v-pill-lock";
    }
    if (tokenInput) {
      tokenInput.value = "";
      tokenInput.focus();
    }
    setGateStatus("Session locked and decrypted WebAssembly memory purged.", false);
  };

  const lockBtn = document.getElementById("lockSessionBtn");
  if (lockBtn) {
    lockBtn.addEventListener("click", lockAndPurge);
  }

  /* Render Decrypted Briefing Tabs */
  const renderBriefingTabs = (briefing) => {
    const howEl = document.getElementById("panelHow");
    const benchEl = document.getElementById("panelBench");
    const defEl = document.getElementById("panelDefense");
    const econEl = document.getElementById("panelEcon");

    // Tab 1: How Our Solution Works
    if (howEl) {
      clearChildren(howEl);
      const grid = el("div", "steps-grid");
      (briefing.how_it_works || []).forEach((s) => {
        const card = el("article", "step-card");
        card.appendChild(el("div", "step-num", `STEP ${s.step}`));
        card.appendChild(el("h3", "", s.title));
        card.appendChild(el("p", "", s.body));
        grid.appendChild(card);
      });
      howEl.appendChild(grid);
    }

    // Tab 2: Verified Silicon Benchmarks
    if (benchEl) {
      clearChildren(benchEl);
      const grid = el("div", "bench-grid");
      (briefing.benchmarks || []).forEach((b) => {
        const card = el("article", "bench-card");
        card.appendChild(el("span", "bench-prov", b.provenance));
        card.appendChild(el("div", "bench-val", b.value));
        card.appendChild(el("div", "bench-label", b.label));
        card.appendChild(el("div", "bench-detail", b.detail));
        grid.appendChild(card);
      });
      benchEl.appendChild(grid);
    }

    // Tab 3: Adversarial & Safety Defenses
    if (defEl) {
      clearChildren(defEl);
      const wrap = el("div", "data-table-wrap");
      const table = el("table", "data-table");
      const thead = el("thead");
      const hr = el("tr");
      ["Code", "Threat / Boundary", "Verified Defense & Physical Interlock", "Verification"].forEach((h) => {
        hr.appendChild(el("th", "", h));
      });
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = el("tbody");
      (briefing.defenses || []).forEach((d) => {
        const tr = el("tr");
        const c0 = el("td");
        c0.appendChild(el("span", "code-badge", d.code));
        const c1 = el("td");
        c1.appendChild(el("strong", "", d.threat));
        const c2 = el("td", "", d.defense);
        const c3 = el("td");
        c3.appendChild(el("span", "status-badge", d.status));
        tr.appendChild(c0);
        tr.appendChild(c1);
        tr.appendChild(c2);
        tr.appendChild(c3);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      defEl.appendChild(wrap);
    }

    // Tab 4: Power, Thermal & Economics
    if (econEl) {
      clearChildren(econEl);
      const ec = briefing.economics || {};
      const summary = el("div", "econ-summary-grid");
      const fmtUsd = (n) => `$${Math.round(Number(n) || 0).toLocaleString("en-US")}`;
      [
        { val: `${ec.tco_ratio ? ec.tco_ratio.toFixed(2) : "0.85"}×`, lbl: `3-Yr All-In vs Incumbent (${fmtUsd(ec.cust_3yr_all_in_usd)} vs ${fmtUsd(ec.incumbent_3yr_tco_usd)})` },
        { val: `${ec.payback_months ? ec.payback_months.toFixed(1) : "15.0"} mo`, lbl: "Customer All-In Payback (Incl. License)" },
        { val: `${fmtUsd(ec.annual_license_usd)}/yr`, lbl: `Enterprise Software License (${ec.sku || "AS"})` },
        { val: `${fmtUsd(ec.pilot_fee_usd)}`, lbl: "90-Day Shadow Pilot (100% Creditable)" }
      ].forEach((tile) => {
        const t = el("div", "econ-tile");
        t.appendChild(el("div", "econ-tile-val", tile.val));
        t.appendChild(el("div", "econ-tile-lbl", tile.lbl));
        summary.appendChild(t);
      });
      econEl.appendChild(summary);

      const wrap = el("div", "data-table-wrap");
      const table = el("table", "data-table");
      const thead = el("thead");
      const hr = el("tr");
      ["Comparison Tier", "Incumbent Baseline", "alphasort / Incumbent (W)", "Power & Heat Cut", "Annual Savings", "Monte-Carlo 95% CI"].forEach((h) => {
        hr.appendChild(el("th", "", h));
      });
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = el("tbody");
      (briefing.power_comparisons || []).forEach((pc) => {
        const tr = el("tr");
        tr.appendChild(el("td", "", pc.tier));
        tr.appendChild(el("td", "", pc.incumbent));
        tr.appendChild(el("td", "", `${pc.tt_w} W vs ${pc.inc_w} W`));
        const tdCut = el("td");
        const cutTxt = pc.reduction_pct >= 0
          ? `-${pc.reduction_pct}% (${Math.round(pc.heat_saved_btu_hr).toLocaleString("en-US")} BTU/hr)`
          : `Multi-Zone Box (+${Math.abs(pc.reduction_pct)}% W · 4×–8× cap)`;
        tdCut.appendChild(el("span", "status-badge", cutTxt));
        tr.appendChild(tdCut);
        const savTxt = pc.annual_mwh_saved >= 0
          ? `${pc.annual_mwh_saved} MWh · ${pc.annual_co2_saved_t} tCO2e`
          : "Consolidates 4–8 site bays";
        tr.appendChild(el("td", "", savTxt));
        tr.appendChild(el("td", "", pc.mc_ci));
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      econEl.appendChild(wrap);

      const bBox = el("div", "boundary-box");
      bBox.appendChild(el("strong", "", `Deployment Scope (${ec.docket_no || "Confidential Dossier"} · ${ec.wave || ""}): `));
      bBox.appendChild(document.createTextNode(`${ec.deployment_scope || ""} — Pilot Platform: ${ec.pilot_platform || ""}. `));
      if (ec.honest_boundary_note) {
        bBox.appendChild(el("strong", "", "Engineering Boundary: "));
        bBox.appendChild(document.createTextNode(ec.honest_boundary_note));
      }
      econEl.appendChild(bBox);
    }

    // Wire tab switching
    const tabBtns = Array.from(document.querySelectorAll("[data-brief-tab]"));
    const tabPanels = Array.from(document.querySelectorAll("[data-brief-panel]"));
    const activateTab = (tabId) => {
      tabBtns.forEach((btn) => {
        const on = btn.getAttribute("data-brief-tab") === tabId;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-selected", String(on));
      });
      tabPanels.forEach((panel) => {
        panel.hidden = panel.getAttribute("data-brief-panel") !== tabId;
      });
    };
    tabBtns.forEach((btn) => {
      btn.onclick = () => activateTab(btn.getAttribute("data-brief-tab"));
    });
    activateTab("how");
  };

  /* Build Interactive Controls & Launch 60 FPS WASM Simulation */
  const mountSimulator = (wasm, briefing, meta) => {
    stopSimulation();
    activeWasm = wasm;
    activeBriefing = briefing;
    activeMeta = meta;
    simPaused = false;

    const sim = briefing.simulator;
    wasm.init((Date.now() ^ (briefing.web_index * 2654435761)) >>> 0);

    // Populate Session Bar & Authorized Vertical Switcher
    const sessMetaEl = document.getElementById("ndaSessionMeta");
    if (sessMetaEl) {
      clearChildren(sessMetaEl);
      const expDate = String(meta.expires_at || "").slice(0, 10);
      [
        ["NDA:", meta.nda_id],
        ["Licensee:", `${meta.licensee} (${meta.role || "NDA"})`],
        ["Expires:", expDate],
        ["Engine:", `WASM v${briefing.schema_version} · ID #${wasm.vertical_id()}`]
      ].forEach(([k, v]) => {
        const span = el("span");
        span.appendChild(document.createTextNode(`${k} `));
        span.appendChild(el("strong", "", v));
        sessMetaEl.appendChild(span);
      });
    }

    const switcherEl = document.getElementById("vSwitcher");
    if (switcherEl) {
      clearChildren(switcherEl);
      const navLabels = briefing.nav_labels || {};
      switcherEl.appendChild(el("span", "v-switch-label", "Authorized NDA Vaults:"));
      (meta.scopes || []).forEach((s) => {
        if (s === "portfolio") {
          const a = el("a", "v-switch-pill", navLabels.portfolio || "Data Room");
          a.href = "../";
          switcherEl.appendChild(a);
          return;
        }
        if (s === "protocol" || s === "gateway" || s === "harness" || s === "mcp-docs") {
          const a = el("a", "v-switch-pill", navLabels[s] || s);
          a.href = `../../${s}/`;
          switcherEl.appendChild(a);
          if (s === "mcp-docs") {
            const th = el("a", "v-switch-pill", `${navLabels.theory || "Causal Theory & Papers"} →`);
            th.href = "../../mcp-docs/#page=causal-theory-papers";
            switcherEl.appendChild(th);
          }
          return;
        }
        const a = el("a", s === slug ? "v-switch-pill is-current" : "v-switch-pill", VERTICAL_NAMES[s] || s);
        a.href = `../${s}/`;
        if (s === slug) a.setAttribute("aria-current", "page");
        switcherEl.appendChild(a);
      });
    }

    // View Mode Buttons
    const modeBtns = Array.from(document.querySelectorAll("[data-sim-view]"));
    const setViewMode = (m) => {
      viewMode = m;
      modeBtns.forEach((b) => {
        const on = b.getAttribute("data-sim-view") === m;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      if (repaintSimOnce) repaintSimOnce();
    };
    modeBtns.forEach((b) => {
      b.onclick = () => setViewMode(b.getAttribute("data-sim-view") || "split");
    });

    // Scenario Preset Buttons
    const scenarioRow = document.getElementById("simScenarios");
    if (scenarioRow) {
      clearChildren(scenarioRow);
      (sim.scenarios || []).forEach((sc, idx) => {
        const b = el("button", idx === 1 ? "ctrl-btn is-active" : "ctrl-btn", sc.name);
        b.type = "button";
        b.title = sc.desc;
        b.onclick = () => {
          wasm.set_scenario(sc.id);
          scenarioRow.querySelectorAll("button").forEach((other) => other.classList.remove("is-active"));
          b.classList.add("is-active");
          syncSlidersFromWasm();
        };
        scenarioRow.appendChild(b);
      });
    }

    // Event Injection Buttons
    const triggerRow = document.getElementById("simTriggers");
    if (triggerRow) {
      clearChildren(triggerRow);
      (sim.triggers || []).forEach((tr) => {
        const b = el("button", "ctrl-btn ctrl-btn-inject", `⚡ ${tr.label}`);
        b.type = "button";
        b.title = tr.detail;
        b.onclick = () => {
          wasm.trigger_event(tr.id);
          if (simPaused) {
            wasm.step(0.016);
            if (repaintSimOnce) repaintSimOnce();
          }
        };
        triggerRow.appendChild(b);
      });
    }

    // Live Parameter Sliders
    const sliderBox = document.getElementById("simSliders");
    const sliderInputs = [];
    if (sliderBox) {
      clearChildren(sliderBox);
      (sim.params || []).forEach((pm) => {
        const wrap = el("div", "ctrl-slider-row");
        const head = el("div", "ctrl-slider-head");
        const lbl = el("label", "", pm.label);
        lbl.htmlFor = `simParam${pm.id}`;
        const valSpan = el("span", "ctrl-slider-val", `${pm.default}${pm.unit}`);
        head.appendChild(lbl);
        head.appendChild(valSpan);
        const inp = document.createElement("input");
        inp.type = "range";
        inp.id = `simParam${pm.id}`;
        inp.min = "5";
        inp.max = "100";
        inp.step = "1";
        inp.value = String(pm.default);
        inp.oninput = () => {
          const pct = Number(inp.value);
          valSpan.textContent = `${pct}${pm.unit}`;
          wasm.set_param(pm.id, pct / 100);
        };
        wrap.appendChild(head);
        wrap.appendChild(inp);
        sliderBox.appendChild(wrap);
        sliderInputs.push({ inp, valSpan, unit: pm.unit, id: pm.id });
      });
    }

    const syncSlidersFromWasm = () => {
      const f32 = new Float32Array(wasm.memory.buffer);
      const tOff = wasm.telemetry_ptr() >>> 2;
      sliderInputs.forEach((s) => {
        const v = Math.round((f32[tOff + 21 + s.id] || 0.5) * 100);
        s.inp.value = String(Math.min(100, Math.max(5, v)));
        s.valSpan.textContent = `${s.inp.value}${s.unit}`;
      });
    };

    // Playback Controls
    const pauseBtn = document.getElementById("simPauseBtn");
    const stepBtn = document.getElementById("simStepBtn");
    const resetBtn = document.getElementById("simResetBtn");
    if (pauseBtn) {
      pauseBtn.textContent = "Pause";
      pauseBtn.onclick = () => {
        simPaused = !simPaused;
        pauseBtn.textContent = simPaused ? "Resume" : "Pause";
      };
    }
    if (stepBtn) {
      stepBtn.onclick = () => {
        simPaused = true;
        if (pauseBtn) pauseBtn.textContent = "Resume";
        wasm.step(0.032);
        if (repaintSimOnce) repaintSimOnce();
      };
    }
    if (resetBtn) {
      resetBtn.onclick = () => {
        wasm.reset((Date.now() ^ (briefing.web_index * 7919)) >>> 0);
        syncSlidersFromWasm();
        if (repaintSimOnce) repaintSimOnce();
      };
    }

    // Telemetry label updates
    const lblDefect = document.getElementById("telDefectLabel");
    const lblTput = document.getElementById("telTputLabel");
    if (lblDefect) lblDefect.textContent = sim.defect_metric || "Causal Defects";
    if (lblTput) lblTput.textContent = sim.throughput_metric || "Effective Throughput";

    const alertBar = document.getElementById("simAlertBar");
    const alertText = document.getElementById("simAlertText");

    // Canvas Rendering Setup
    const canvas = document.getElementById("simCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cw = 960;
    let ch = 440;
    const fitCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = Math.max(320, Math.floor(rect.width || 960));
      ch = Math.max(320, Math.floor(rect.height || 440));
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fitCanvas();

    const mem = wasm.memory;
    const nOff = wasm.nodes_ptr() >>> 2;
    const eOff = wasm.edges_ptr() >>> 2;
    const pOff = wasm.packets_ptr() >>> 2;
    const wOff = wasm.waves_ptr() >>> 2;
    const tOff = wasm.telemetry_ptr() >>> 2;
    const hOff = wasm.history_ptr() >>> 2;
    const hLen = wasm.history_len();

    // Silicon Architecture Comparator (WASM Die Visualizer) Setup
    const sil = briefing.silicon || null;
    const silCanvas = document.getElementById("silCanvas");
    const silCtx = silCanvas ? silCanvas.getContext("2d") : null;
    const hasSilWasm = Boolean(
      sil &&
      silCtx &&
      typeof wasm.sil_tiles_ptr === "function" &&
      typeof wasm.sil_metrics_ptr === "function"
    );

    let scw = 960;
    let sch = 470;
    const fitSilCanvas = () => {
      if (!silCanvas || !silCtx) return;
      const rect = silCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      scw = Math.max(320, Math.floor(rect.width || 960));
      sch = Math.max(360, Math.floor(rect.height || 470));
      silCanvas.width = Math.floor(scw * dpr);
      silCanvas.height = Math.floor(sch * dpr);
      silCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    let activeTierIdx = 0;
    let activeIncIdx = 0;

    if (hasSilWasm) {
      fitSilCanvas();

      const hl = document.getElementById("silHeadline");
      const sm = document.getElementById("silSummary");
      if (hl) hl.textContent = sil.headline || "";
      if (sm) sm.textContent = sil.advantage_summary || "";

      const updateSilNotes = () => {
        const tier = (sil.tt_tiers || [])[activeTierIdx] || {};
        const inc = (sil.incumbents || [])[activeIncIdx] || {};
        const incTag = document.getElementById("silIncTag");
        const incBot = document.getElementById("silIncBottleneck");
        const tierTag = document.getElementById("silTierTag");
        const tierProv = document.getElementById("silTierProvenance");
        if (incTag) incTag.textContent = `Incumbent Bottleneck · ${inc.name || ""}`;
        if (incBot) incBot.textContent = inc.bottleneck || "";
        if (tierTag) tierTag.textContent = `${tier.name || ""} · ${tier.badge || ""}`;
        if (tierProv) tierProv.textContent = `${tier.specs || ""} — ${tier.provenance || ""}`;
      };

      const tierBtnsBox = document.getElementById("silTierBtns");
      if (tierBtnsBox) {
        clearChildren(tierBtnsBox);
        (sil.tt_tiers || []).forEach((tier, idx) => {
          const b = el("button", idx === 0 ? "ctrl-btn is-active" : "ctrl-btn", tier.name);
          b.type = "button";
          b.title = tier.specs || "";
          b.onclick = () => {
            activeTierIdx = idx;
            wasm.sil_set_mode(activeTierIdx, activeIncIdx);
            tierBtnsBox.querySelectorAll("button").forEach((o) => o.classList.remove("is-active"));
            b.classList.add("is-active");
            updateSilNotes();
            if (repaintSimOnce) repaintSimOnce();
          };
          tierBtnsBox.appendChild(b);
        });
      }

      const incBtnsBox = document.getElementById("silIncBtns");
      if (incBtnsBox) {
        clearChildren(incBtnsBox);
        (sil.incumbents || []).forEach((inc, idx) => {
          const b = el("button", idx === 0 ? "ctrl-btn is-active" : "ctrl-btn", inc.name);
          b.type = "button";
          b.title = inc.arch_tag || "";
          b.onclick = () => {
            activeIncIdx = idx;
            wasm.sil_set_mode(activeTierIdx, activeIncIdx);
            incBtnsBox.querySelectorAll("button").forEach((o) => o.classList.remove("is-active"));
            b.classList.add("is-active");
            updateSilNotes();
            if (repaintSimOnce) repaintSimOnce();
          };
          incBtnsBox.appendChild(b);
        });
      }

      const fireBtn = document.getElementById("silFireBtn");
      if (fireBtn) {
        fireBtn.onclick = () => {
          wasm.sil_fire_wave();
          if (simPaused) {
            wasm.step(0.016);
            if (repaintSimOnce) repaintSimOnce();
          }
        };
      }

      updateSilNotes();

      // Render 4 Vertical-Specific Architectural Pillars
      const pillarsBox = document.getElementById("silPillars");
      if (pillarsBox) {
        clearChildren(pillarsBox);
        (sil.pillars || []).forEach((pl) => {
          const card = el("article", "step-card");
          card.appendChild(el("div", "step-num", pl.code));
          card.appendChild(el("h3", "", pl.title));
          card.appendChild(el("p", "", pl.body));
          pillarsBox.appendChild(card);
        });
      }

      // Render Vendor Hardware Comparison Matrix Table
      const matWrap = document.getElementById("silMatrixWrap");
      if (matWrap) {
        clearChildren(matWrap);
        const table = el("table", "data-table");
        const thead = el("thead");
        const hr = el("tr");
        const inc0 = (sil.incumbents || [])[0] || {};
        const inc1 = (sil.incumbents || [])[1] || {};
        [
          "Architecture Dimension",
          sil.target_col_header || "alphasort Target Silicon",
          inc0.name || "Incumbent A",
          inc1.name || "Incumbent B"
        ].forEach((h) => hr.appendChild(el("th", "", h)));
        thead.appendChild(hr);
        table.appendChild(thead);

        const tbody = el("tbody");
        (sil.comparison_matrix || []).forEach((row) => {
          const tr = el("tr");
          const c0 = el("td");
          c0.appendChild(el("strong", "", row.dimension));
          const c1 = el("td", "sil-col-tt", row.target_hw || "");
          const c2 = el("td", "", row.inc_a);
          const c3 = el("td", "", row.inc_b);
          tr.appendChild(c0);
          tr.appendChild(c1);
          tr.appendChild(c2);
          tr.appendChild(c3);
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        matWrap.appendChild(table);
      }

      const provBox = document.getElementById("silProvBox");
      if (provBox) {
        clearChildren(provBox);
        provBox.appendChild(el("strong", "", "Verification & Provenance: "));
        provBox.appendChild(document.createTextNode(sil.provenance_note || ""));
      }
    }

    const silTileOff = hasSilWasm ? (wasm.sil_tiles_ptr() >>> 2) : 0;
    const silLinkOff = hasSilWasm ? (wasm.sil_links_ptr() >>> 2) : 0;
    const silPulseOff = hasSilWasm ? (wasm.sil_pulses_ptr() >>> 2) : 0;
    const silMetricOff = hasSilWasm ? (wasm.sil_metrics_ptr() >>> 2) : 0;

    const paintSilicon = (f32, isLight) => {
      if (!hasSilWasm || !silCtx) return;
      silCtx.clearRect(0, 0, scw, sch);

      const gaugeH = 92;
      const dieH = sch - gaugeH;
      const stacked = scw < 740;
      const labels = sil.tile_labels || [];
      const curTier = (sil.tt_tiers || [])[activeTierIdx] || {};
      const curInc = (sil.incumbents || [])[activeIncIdx] || {};

      const drawDiePane = (paneId, rx, ry, rw, rh) => {
        const padX = 22;
        const padTop = 44;
        const padBot = 16;
        const gx = rx + padX;
        const gy = ry + padTop;
        const gw = Math.max(100, rw - padX * 2);
        const gh = Math.max(100, rh - padTop - padBot);

        silCtx.save();
        silCtx.fillStyle = isLight
          ? (paneId === 1 ? "rgba(255, 255, 255, 0.94)" : "rgba(248, 250, 252, 0.92)")
          : (paneId === 1 ? "rgba(6, 13, 25, 0.95)" : "rgba(15, 11, 18, 0.92)");
        silCtx.fillRect(rx, ry, rw, rh);

        // Die outline frame
        silCtx.strokeStyle = paneId === 1
          ? (isLight ? "rgba(2, 132, 199, 0.25)" : "rgba(0, 229, 255, 0.22)")
          : (isLight ? "rgba(220, 38, 38, 0.22)" : "rgba(248, 113, 113, 0.22)");
        silCtx.lineWidth = 1;
        silCtx.strokeRect(gx - 8, gy - 6, gw + 16, gh + 12);

        // Pane Header
        silCtx.font = "600 11px 'JetBrains Mono', monospace";
        silCtx.fillStyle = paneId === 1
          ? (isLight ? "#0284c7" : "#00e5ff")
          : (isLight ? "#dc2626" : "#f87171");
        const headTag = paneId === 1
          ? `● ${curTier.name || "TARGET DIE"} · ${curTier.badge || ""}`
          : `▲ ${curInc.arch_tag || "INCUMBENT"} · ${curInc.name || ""}`;
        silCtx.fillText(headTag.slice(0, 56), rx + 14, ry + 20);

        silCtx.font = "400 10px 'JetBrains Mono', monospace";
        silCtx.fillStyle = isLight ? "#475569" : "#94a3b8";
        const subTag = paneId === 1
          ? `${sil.target_die_subtitle || "Deterministic Mesh"} · -${f32[silMetricOff + 13].toFixed(1)}% sparse sync · ${Math.round(f32[silMetricOff + 14])}/12 tiles active`
          : `Lockstep / Global Barrier · ${Math.round(f32[silMetricOff + 3])} W · ${f32[silMetricOff + 7].toFixed(1)} °C peak`;
        silCtx.fillText(subTag, rx + 14, ry + 34);

        // Wrap-around mesh guide lines on right die
        if (paneId === 1) {
          silCtx.save();
          silCtx.strokeStyle = isLight ? "rgba(2, 132, 199, 0.18)" : "rgba(0, 229, 255, 0.16)";
          silCtx.setLineDash([4, 4]);
          silCtx.lineWidth = 1;
          for (let r = 0; r < 3; r += 1) {
            const ryArc = gy + (0.34 + r * 0.24) * gh;
            silCtx.beginPath();
            silCtx.moveTo(gx + 0.05 * gw, ryArc);
            silCtx.lineTo(gx + 0.95 * gw, ryArc);
            silCtx.stroke();
          }
          silCtx.restore();
        }

        // 1. Interconnect Links
        const lCount = wasm.sil_links_len();
        for (let i = 0; i < lCount; i += 1) {
          const o = silLinkOff + i * 7;
          if (Math.round(f32[o]) !== paneId) continue;
          const x1 = gx + f32[o + 1] * gw;
          const y1 = gy + f32[o + 2] * gh;
          const x2 = gx + f32[o + 3] * gw;
          const y2 = gy + f32[o + 4] * gh;
          const kind = Math.round(f32[o + 5]);

          silCtx.strokeStyle = kind === 1
            ? (isLight ? "rgba(220, 38, 38, 0.26)" : "rgba(248, 113, 113, 0.25)")
            : kind === 3
              ? (isLight ? "rgba(5, 150, 105, 0.42)" : "rgba(52, 211, 153, 0.36)")
              : (isLight ? "rgba(2, 132, 199, 0.30)" : "rgba(0, 229, 255, 0.28)");
          silCtx.lineWidth = kind === 3 ? 1.5 : 1.25;
          silCtx.beginPath();
          silCtx.moveTo(x1, y1);
          silCtx.lineTo(x2, y2);
          silCtx.stroke();
        }

        // 2. Silicon Tiles (Cores / SMs / LUTs / Memory Walls / Fabric)
        const tCount = wasm.sil_tiles_len();
        for (let i = 0; i < tCount; i += 1) {
          const o = silTileOff + i * 10;
          if (Math.round(f32[o]) !== paneId) continue;
          const cx = gx + f32[o + 1] * gw;
          const cy = gy + f32[o + 2] * gh;
          const tw = Math.max(38, f32[o + 3] * gw);
          const th = Math.max(24, f32[o + 4] * gh);
          const kind = Math.round(f32[o + 5]);
          const state = Math.round(f32[o + 6]);
          const heat = f32[o + 7];
          const act = f32[o + 8];
          const lid = Math.round(f32[o + 9]);

          const x0 = cx - tw * 0.5;
          const y0 = cy - th * 0.5;

          // Fill reflects real-time thermal heat / gated cool idle
          let fill;
          let stroke;
          if (paneId === 1) {
            if (kind === 7) {
              fill = isLight ? "rgba(209, 250, 229, 0.9)" : "rgba(6, 78, 59, 0.65)";
              stroke = isLight ? "#059669" : "#34d399";
            } else if (act > 0.25) {
              fill = isLight ? "rgba(224, 242, 254, 0.95)" : "rgba(8, 47, 73, 0.88)";
              stroke = state === 4 ? (isLight ? "#059669" : "#34d399") : (isLight ? "#0284c7" : "#00e5ff");
            } else {
              // Cool gated idle tile!
              fill = isLight ? "rgba(241, 245, 249, 0.85)" : "rgba(15, 23, 42, 0.72)";
              stroke = isLight ? "rgba(100, 116, 139, 0.45)" : "rgba(100, 116, 139, 0.4)";
            }
          } else {
            // Incumbent die: warm/hot lockstep or memory-wall bottleneck
            const hot = Math.min(1, heat);
            if (kind === 2) {
              fill = isLight ? `rgba(254, 202, 202, ${(0.55 + hot * 0.4).toFixed(2)})` : `rgba(127, 29, 29, ${(0.48 + hot * 0.42).toFixed(2)})`;
              stroke = "#ef4444";
            } else if (kind === 3) {
              fill = isLight ? "rgba(254, 243, 199, 0.9)" : "rgba(120, 53, 15, 0.58)";
              stroke = "#f59e0b";
            } else {
              fill = isLight ? `rgba(254, 226, 226, ${(0.45 + hot * 0.4).toFixed(2)})` : `rgba(95, 24, 24, ${(0.36 + hot * 0.45).toFixed(2)})`;
              stroke = act > 0.4 ? "#f97316" : (isLight ? "#dc2626" : "#f87171");
            }
          }

          silCtx.fillStyle = fill;
          silCtx.strokeStyle = stroke;
          silCtx.lineWidth = act > 0.3 ? 1.8 : 1.15;
          silCtx.fillRect(x0, y0, tw, th);
          silCtx.strokeRect(x0, y0, tw, th);

          // Inside each Target Tile: draw dual sub-blocks + shared local memory bar (decrypted labels)
          if (paneId === 1 && kind === 0 && tw > 48 && th > 28) {
            const subLabels = sil.tile_sub_labels || ["CTRL", "MAT", "LOCAL", "IDLE"];
            const subW = (tw - 9) * 0.5;
            const subH = th * 0.44;
            silCtx.fillStyle = act > 0.25
              ? (isLight ? "rgba(2, 132, 199, 0.16)" : "rgba(0, 229, 255, 0.18)")
              : (isLight ? "rgba(148, 163, 184, 0.14)" : "rgba(148, 163, 184, 0.10)");
            silCtx.fillRect(x0 + 3, y0 + 3, subW, subH);
            silCtx.fillRect(x0 + 6 + subW, y0 + 3, subW, subH);

            // Shared local memory strip at bottom of tile
            silCtx.fillStyle = act > 0.25
              ? (isLight ? "rgba(5, 150, 105, 0.25)" : "rgba(52, 211, 153, 0.24)")
              : (isLight ? "rgba(148, 163, 184, 0.12)" : "rgba(148, 163, 184, 0.08)");
            silCtx.fillRect(x0 + 3, y0 + subH + 6, tw - 6, Math.max(7, th - subH - 9));

            silCtx.font = "600 8.5px 'JetBrains Mono', monospace";
            silCtx.textAlign = "center";
            silCtx.fillStyle = act > 0.25 ? (isLight ? "#0369a1" : "#e0f9ff") : (isLight ? "#64748b" : "#94a3b8");
            silCtx.fillText(subLabels[0] || "CTRL", x0 + 3 + subW * 0.5, y0 + 3 + subH * 0.65);
            silCtx.fillText(subLabels[1] || "MAT", x0 + 6 + subW * 1.5, y0 + 3 + subH * 0.65);
            silCtx.fillText(act > 0.25 ? (subLabels[2] || "MEM") : (subLabels[3] || "IDLE"), cx, y0 + th - 4);
            silCtx.textAlign = "left";
          } else {
            const rawLbl = labels[lid] || "";
            silCtx.font = "600 9.5px 'JetBrains Mono', monospace";
            silCtx.textAlign = "center";
            silCtx.fillStyle = isLight ? "#0f172a" : "#f1f5f9";
            let txt = rawLbl;
            while (txt.length > 8 && silCtx.measureText(txt).width > tw - 8) {
              txt = `${txt.slice(0, -3)}..`;
            }
            silCtx.fillText(txt, cx, cy + 3);
            silCtx.textAlign = "left";
          }
        }

        // 3. Hardware Execution Pulses
        const pCount = wasm.sil_pulses_len();
        for (let i = 0; i < pCount; i += 1) {
          const o = silPulseOff + i * 8;
          if (Math.round(f32[o]) !== paneId) continue;
          const x1 = gx + f32[o + 1] * gw;
          const y1 = gy + f32[o + 2] * gh;
          const x2 = gx + f32[o + 3] * gw;
          const y2 = gy + f32[o + 4] * gh;
          const t = f32[o + 5];
          const kind = Math.round(f32[o + 6]);
          const size = f32[o + 7];

          const tail = Math.max(0, t - 0.18);
          const tx = x1 + (x2 - x1) * tail;
          const ty = y1 + (y2 - y1) * tail;
          const hx = x1 + (x2 - x1) * t;
          const hy = y1 + (y2 - y1) * t;

          let color = isLight ? "#0284c7" : "#00e5ff";
          if (kind === 2) color = "#f59e0b";
          else if (kind === 3) color = "#ef4444";
          else if (kind === 4) color = isLight ? "#059669" : "#34d399";

          silCtx.strokeStyle = color;
          silCtx.lineWidth = 2.1 * size;
          silCtx.lineCap = "round";
          silCtx.beginPath();
          silCtx.moveTo(tx, ty);
          silCtx.lineTo(hx, hy);
          silCtx.stroke();

          silCtx.fillStyle = color;
          silCtx.beginPath();
          silCtx.arc(hx, hy, 2.5 * size, 0, Math.PI * 2);
          silCtx.fill();
        }

        silCtx.restore();
      };

      if (stacked) {
        const hh = Math.floor(dieH * 0.5);
        drawDiePane(0, 0, 0, scw, hh);
        drawDiePane(1, 0, hh, scw, dieH - hh);
      } else {
        const hw = Math.floor(scw * 0.5);
        drawDiePane(0, 0, 0, hw, dieH);
        drawDiePane(1, hw, 0, scw - hw, dieH);
      }

      // Bottom Rust-Computed Hardware Comparison Bar Gauges
      silCtx.save();
      silCtx.fillStyle = isLight ? "rgba(241, 245, 249, 0.96)" : "rgba(5, 9, 18, 0.95)";
      silCtx.fillRect(0, dieH, scw, gaugeH);
      silCtx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.12)" : "rgba(148, 163, 184, 0.16)";
      silCtx.beginPath();
      silCtx.moveTo(0, dieH);
      silCtx.lineTo(scw, dieH);
      silCtx.stroke();

      const incW = f32[silMetricOff + 3];
      const ttW = f32[silMetricOff + 4];
      const incBtu = f32[silMetricOff + 5];
      const ttBtu = f32[silMetricOff + 6];
      const incTj = f32[silMetricOff + 7];
      const ttTj = f32[silMetricOff + 8];
      const incLat = f32[silMetricOff + 9];
      const ttLat = f32[silMetricOff + 10];
      const pwrCut = f32[silMetricOff + 11];
      const latX = f32[silMetricOff + 12];

      const pwrTitle = pwrCut >= 0
        ? `FACILITY POWER (-${Math.round(pwrCut)}%)`
        : `8-ASIC BOX (+${Math.round(-pwrCut)}% W · 4×–8× CAP)`;
      const bars = [
        { title: pwrTitle, incV: incW, ttV: ttW, incS: `${Math.round(incW)}W`, ttS: `${Math.round(ttW)}W` },
        { title: "HEAT REJECTION (BTU/HR)", incV: incBtu, ttV: ttBtu, incS: `${Math.round(incBtu).toLocaleString("en-US")}`, ttS: `${Math.round(ttBtu).toLocaleString("en-US")}` },
        { title: "PEAK JUNCTION TEMP", incV: incTj, ttV: ttTj, incS: `${incTj.toFixed(1)}°C`, ttS: `${ttTj.toFixed(1)}°C` },
        { title: `CONTROL LATENCY (${latX.toFixed(1)}× FASTER)`, incV: incLat, ttV: ttLat, incS: `${Math.round(incLat)}µs`, ttS: `${ttLat.toFixed(1)}µs` }
      ];

      const cols = scw < 680 ? 2 : 4;
      const cellW = Math.floor((scw - 28) / cols);
      const rowH = cols === 2 ? 42 : gaugeH - 12;
      bars.forEach((b, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const bx = 14 + col * cellW;
        const by = dieH + 8 + row * rowH;
        const bw = cellW - 16;
        const maxV = Math.max(1, b.incV, b.ttV);

        silCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        silCtx.fillStyle = isLight ? "#334155" : "#cbd5e1";
        silCtx.fillText(b.title, bx, by + 10);

        const trackY1 = by + 17;
        const trackH = cols === 2 ? 7 : 10;
        silCtx.fillStyle = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.14)";
        silCtx.fillRect(bx, trackY1, bw, trackH);
        silCtx.fillStyle = isLight ? "#dc2626" : "#f87171";
        silCtx.fillRect(bx, trackY1, Math.max(4, bw * (b.incV / maxV)), trackH);

        const trackY2 = trackY1 + trackH + 5;
        silCtx.fillStyle = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.14)";
        silCtx.fillRect(bx, trackY2, bw, trackH);
        silCtx.fillStyle = isLight ? "#0284c7" : "#00e5ff";
        silCtx.fillRect(bx, trackY2, Math.max(4, bw * (b.ttV / maxV)), trackH);

        if (cols === 4) {
          silCtx.font = "500 9.5px 'JetBrains Mono', monospace";
          silCtx.fillStyle = isLight ? "#0284c7" : "#00e5ff";
          silCtx.fillText(`Target: ${b.ttS}`, bx, trackY2 + trackH + 14);
          silCtx.fillStyle = isLight ? "#dc2626" : "#f87171";
          silCtx.textAlign = "right";
          silCtx.fillText(`Vendor: ${b.incS}`, bx + bw, trackY2 + trackH + 14);
          silCtx.textAlign = "left";
        }
      });

      if (meta && meta.watermark) {
        silCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        silCtx.fillStyle = isLight ? "rgba(15, 23, 42, 0.24)" : "rgba(148, 163, 184, 0.24)";
        silCtx.textAlign = "right";
        silCtx.fillText(meta.watermark, scw - 12, dieH - 6);
        silCtx.textAlign = "left";
      }
      silCtx.restore();
    };

    // Information / Packet Throughput Comparator (WASM Flow & Scaling Visualizer) Setup
    const tp = briefing.throughput || null;
    const tpCanvas = document.getElementById("tpCanvas");
    const tpCtx = tpCanvas ? tpCanvas.getContext("2d") : null;
    const hasTpWasm = Boolean(
      tp &&
      tpCtx &&
      typeof wasm.tp_packets_ptr === "function" &&
      typeof wasm.tp_curve_ptr === "function" &&
      typeof wasm.tp_metrics_ptr === "function"
    );

    let tcw = 960;
    let tch = 440;
    const fitTpCanvas = () => {
      if (!tpCanvas || !tpCtx) return;
      const rect = tpCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      tcw = Math.max(320, Math.floor(rect.width || 960));
      tch = Math.max(360, Math.floor(rect.height || 440));
      tpCanvas.width = Math.floor(tcw * dpr);
      tpCanvas.height = Math.floor(tch * dpr);
      tpCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    let activeTpMode = 0;

    if (hasTpWasm) {
      fitTpCanvas();

      const tpHl = document.getElementById("tpHeadline");
      const tpSm = document.getElementById("tpSummary");
      if (tpHl) tpHl.textContent = tp.headline || "";
      if (tpSm) tpSm.textContent = tp.summary || "";

      const tpModeBox = document.getElementById("tpModeBtns");
      if (tpModeBox) {
        clearChildren(tpModeBox);
        (tp.mode_labels || []).forEach((label, idx) => {
          const b = el("button", idx === 0 ? "ctrl-btn is-active" : "ctrl-btn", label);
          b.type = "button";
          b.onclick = () => {
            activeTpMode = idx;
            wasm.tp_set_mode(activeTpMode);
            tpModeBox.querySelectorAll("button").forEach((o) => o.classList.remove("is-active"));
            b.classList.add("is-active");
            if (repaintSimOnce) repaintSimOnce();
          };
          tpModeBox.appendChild(b);
        });
      }

      const tpLoadSlider = document.getElementById("tpLoadSlider");
      const tpLoadVal = document.getElementById("tpLoadVal");
      if (tpLoadSlider) {
        tpLoadSlider.value = "72";
        if (tpLoadVal) tpLoadVal.textContent = "72%";
        tpLoadSlider.oninput = () => {
          const pct = Number(tpLoadSlider.value);
          if (tpLoadVal) tpLoadVal.textContent = `${pct}%`;
          wasm.tp_set_load(pct / 100);
          if (repaintSimOnce) repaintSimOnce();
        };
      }

      const tpSurgeBtn = document.getElementById("tpSurgeBtn");
      if (tpSurgeBtn) {
        tpSurgeBtn.onclick = () => {
          wasm.tp_trigger_surge();
          if (simPaused) {
            wasm.step(0.016);
            if (repaintSimOnce) repaintSimOnce();
          }
        };
      }

      const legBar = document.getElementById("tpLegendBar");
      if (legBar) {
        clearChildren(legBar);
        const legLabels = tp.legend_labels || ["Useful Payload", "Protocol Overhead", "Contention Stall"];
        const dotClasses = ["tp-dot tp-dot-useful", "tp-dot tp-dot-ovh", "tp-dot tp-dot-stall"];
        legLabels.forEach((txt, i) => {
          const item = el("span", "tp-leg-item");
          item.appendChild(el("span", dotClasses[i] || "tp-dot tp-dot-useful"));
          item.appendChild(document.createTextNode(txt));
          legBar.appendChild(item);
        });
      }

      const tpAnchor = document.getElementById("tpKpiAnchor");
      if (tpAnchor) tpAnchor.textContent = tp.measured_anchor || "--";

      const tpProv = document.getElementById("tpProvBox");
      if (tpProv) {
        clearChildren(tpProv);
        tpProv.appendChild(el("strong", "", "Measurement & Provenance: "));
        tpProv.appendChild(document.createTextNode(tp.provenance_note || ""));
      }
    }

    const tpPktOff = hasTpWasm ? (wasm.tp_packets_ptr() >>> 2) : 0;
    const tpCurveOff = hasTpWasm ? (wasm.tp_curve_ptr() >>> 2) : 0;
    const tpCurveLen = hasTpWasm ? wasm.tp_curve_len() : 0;
    const tpMetricOff = hasTpWasm ? (wasm.tp_metrics_ptr() >>> 2) : 0;

    const paintThroughput = (f32, isLight) => {
      if (!hasTpWasm || !tpCtx) return;
      tpCtx.clearRect(0, 0, tcw, tch);

      const flowH = Math.floor(tch * 0.50);
      const chartY = flowH;
      const chartH = tch - flowH;

      // Background
      tpCtx.fillStyle = isLight ? "rgba(248, 250, 252, 0.96)" : "rgba(6, 11, 21, 0.96)";
      tpCtx.fillRect(0, 0, tcw, tch);

      const laneLabels = tp.lane_labels || ["Target Platform", "Incumbent A", "Incumbent B"];
      const unit = tp.metric_unit || "";
      const effUnit = tp.eff_unit || "";
      const laneGps = [f32[tpMetricOff + 3], f32[tpMetricOff + 4], f32[tpMetricOff + 5]];
      const laneEffs = [f32[tpMetricOff + 6], f32[tpMetricOff + 7], f32[tpMetricOff + 8]];
      const laneOvhs = [f32[tpMetricOff + 9], f32[tpMetricOff + 10], f32[tpMetricOff + 11]];
      const loadVal = f32[tpMetricOff + 1];
      const surgeVal = f32[tpMetricOff + 2];

      const padX = 16;
      const pipeW = tcw - padX * 2;
      const laneH = Math.floor((flowH - 22) / 3);
      const maxGp = Math.max(1, laneGps[0], laneGps[1], laneGps[2]);

      // 1. Draw 3 Horizontal Information / Packet Flow Lanes
      for (let lane = 0; lane < 3; lane += 1) {
        const ly = 12 + lane * laneH;
        const pipeTop = ly + 17;
        const pipeH = Math.max(22, laneH - 25);

        // Lane Header & Live Metric
        tpCtx.font = "600 10.5px 'JetBrains Mono', monospace";
        tpCtx.fillStyle = lane === 0
          ? (isLight ? "#0284c7" : "#00e5ff")
          : lane === 1
            ? (isLight ? "#d97706" : "#fbbf24")
            : (isLight ? "#dc2626" : "#f87171");
        tpCtx.fillText(laneLabels[lane] || `Lane ${lane}`, padX, ly + 11);

        const metricStr = activeTpMode === 1
          ? `${laneEffs[lane].toFixed(1)} ${effUnit}  ·  ${laneOvhs[lane].toFixed(0)}% overhead`
          : `${laneGps[lane].toFixed(1)} ${unit}  ·  ${laneOvhs[lane].toFixed(0)}% overhead`;
        tpCtx.textAlign = "right";
        tpCtx.fillStyle = isLight ? "#334155" : "#cbd5e1";
        tpCtx.fillText(metricStr, tcw - padX, ly + 11);
        tpCtx.textAlign = "left";

        // Pipe Track
        tpCtx.fillStyle = isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(148, 163, 184, 0.09)";
        tpCtx.fillRect(padX, pipeTop, pipeW, pipeH);

        // Live Goodput Fill Bar inside Track
        const frac = Math.min(1, Math.max(0.05, laneGps[lane] / maxGp));
        tpCtx.fillStyle = lane === 0
          ? (isLight ? "rgba(2, 132, 199, 0.14)" : "rgba(0, 229, 255, 0.12)")
          : lane === 1
            ? (isLight ? "rgba(217, 119, 6, 0.12)" : "rgba(245, 158, 11, 0.10)")
            : (isLight ? "rgba(220, 38, 38, 0.12)" : "rgba(239, 68, 68, 0.10)");
        tpCtx.fillRect(padX, pipeTop, pipeW * frac, pipeH);

        // Pipe Border
        tpCtx.strokeStyle = lane === 0
          ? (isLight ? "rgba(2, 132, 199, 0.35)" : "rgba(0, 229, 255, 0.35)")
          : (surgeVal > 0.1 ? "rgba(239, 68, 68, 0.55)" : (isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(148, 163, 184, 0.16)"));
        tpCtx.lineWidth = 1;
        tpCtx.strokeRect(padX, pipeTop, pipeW, pipeH);
      }

      // 2. Render Streaming WASM Packets Inside Each Lane
      const pCount = wasm.tp_packets_len();
      for (let i = 0; i < pCount; i += 1) {
        const o = tpPktOff + i * 7;
        const lane = Math.round(f32[o]);
        if (lane < 0 || lane > 2) continue;
        const pxNorm = f32[o + 1];
        const yOff = f32[o + 2];
        const kind = Math.round(f32[o + 4]);
        const size = f32[o + 5];
        const alpha = f32[o + 6];

        const ly = 12 + lane * laneH;
        const pipeTop = ly + 17;
        const pipeH = Math.max(22, laneH - 25);
        const cx = padX + pxNorm * pipeW;
        const cy = pipeTop + pipeH * 0.5 + yOff * (pipeH * 0.28);

        tpCtx.save();
        tpCtx.globalAlpha = Math.max(0.05, Math.min(1, alpha));
        if (kind === 0) {
          // Useful payload capsule
          const pw = (lane === 0 ? 14 : 10) * size;
          const ph = 4.2 * size;
          tpCtx.fillStyle = lane === 0
            ? (isLight ? "#0284c7" : "#00e5ff")
            : (isLight ? "#059669" : "#34d399");
          tpCtx.fillRect(cx - pw * 0.5, cy - ph * 0.5, pw, ph);
        } else if (kind === 1) {
          // Protocol / sync / padding overhead dash
          tpCtx.fillStyle = "#f59e0b";
          tpCtx.fillRect(cx - 4, cy - 1.8, 8, 3.6);
        } else {
          // Contention stall / drop alert X
          tpCtx.strokeStyle = "#ef4444";
          tpCtx.lineWidth = 2;
          tpCtx.beginPath();
          tpCtx.moveTo(cx - 4.5, cy - 4.5);
          tpCtx.lineTo(cx + 4.5, cy + 4.5);
          tpCtx.moveTo(cx + 4.5, cy - 4.5);
          tpCtx.lineTo(cx - 4.5, cy + 4.5);
          tpCtx.stroke();
        }
        tpCtx.restore();
      }

      // 3. Bottom Rust-Computed Scaling / Efficiency Chart
      tpCtx.save();
      tpCtx.fillStyle = isLight ? "rgba(241, 245, 249, 0.96)" : "rgba(4, 8, 16, 0.96)";
      tpCtx.fillRect(0, chartY, tcw, chartH);
      tpCtx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(148, 163, 184, 0.16)";
      tpCtx.beginPath();
      tpCtx.moveTo(0, chartY);
      tpCtx.lineTo(tcw, chartY);
      tpCtx.stroke();

      const cTitles = tp.curve_titles || ["GOODPUT", "EFFICIENCY", "MULTI-CORE SCALING"];
      tpCtx.font = "600 10px 'JetBrains Mono', monospace";
      tpCtx.fillStyle = isLight ? "#334155" : "#cbd5e1";
      tpCtx.fillText(cTitles[activeTpMode] || cTitles[0], padX, chartY + 18);

      const gx = padX + 42;
      const gy = chartY + 38;
      const gw = Math.max(120, tcw - gx - padX - 14);
      const gh = Math.max(66, chartH - 62);

      // Horizontal grid lines
      tpCtx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.1)";
      tpCtx.lineWidth = 1;
      for (let g = 0; g <= 3; g += 1) {
        const yLine = gy + (gh * g) / 3;
        tpCtx.beginPath();
        tpCtx.moveTo(gx, yLine);
        tpCtx.lineTo(gx + gw, yLine);
        tpCtx.stroke();
      }

      if (activeTpMode === 2 && tpCurveLen > 0) {
        // Multi-core scaling bars + throughput overlay (labels decrypted from vault)
        let maxJ = 2100;
        let maxDecS = 135;
        for (let i = 0; i < tpCurveLen; i += 1) {
          const o = tpCurveOff + i * 4;
          if (f32[o + 1] > maxJ) maxJ = f32[o + 1] * 1.1;
          if (f32[o + 3] > maxDecS) maxDecS = f32[o + 3] * 1.12;
        }
        const slotW = gw / tpCurveLen;
        for (let i = 0; i < tpCurveLen; i += 1) {
          const o = tpCurveOff + i * 4;
          const cores = Math.round(f32[o]);
          const optJ = f32[o + 1];
          const denseJ = f32[o + 2];
          const cx = gx + i * slotW + slotW * 0.5;
          const bw = Math.max(10, Math.min(26, slotW * 0.28));

          const hOpt = (optJ / maxJ) * gh;
          const hDen = (denseJ / maxJ) * gh;

          tpCtx.fillStyle = isLight ? "#0284c7" : "#00e5ff";
          tpCtx.fillRect(cx - bw - 1, gy + gh - hOpt, bw, hOpt);

          tpCtx.fillStyle = isLight ? "rgba(217, 119, 6, 0.65)" : "rgba(245, 158, 11, 0.65)";
          tpCtx.fillRect(cx + 1, gy + gh - hDen, bw, hDen);

          tpCtx.font = "500 9.5px 'JetBrains Mono', monospace";
          tpCtx.textAlign = "center";
          tpCtx.fillStyle = isLight ? "#475569" : "#94a3b8";
          tpCtx.fillText(`${cores}c`, cx, gy + gh + 14);
          if (i === 5 || i === 6) {
            tpCtx.fillStyle = isLight ? "#0284c7" : "#00e5ff";
            tpCtx.fillText(`${Math.round(optJ)}`, cx - bw * 0.5, gy + gh - hOpt - 4);
          }
          tpCtx.textAlign = "left";
        }

        // Overlay throughput curve (emerald)
        tpCtx.strokeStyle = isLight ? "#059669" : "#34d399";
        tpCtx.lineWidth = 2.2;
        tpCtx.beginPath();
        for (let i = 0; i < tpCurveLen; i += 1) {
          const o = tpCurveOff + i * 4;
          const cx = gx + i * slotW + slotW * 0.5;
          const cy = gy + gh - (f32[o + 3] / maxDecS) * gh;
          if (i === 0) tpCtx.moveTo(cx, cy);
          else tpCtx.lineTo(cx, cy);
        }
        tpCtx.stroke();

        // Draw decrypted scaling legend cleanly above plot area (clipped safely on mobile)
        let sLeg = tp.scaling_legend || "";
        tpCtx.font = "500 9px 'JetBrains Mono', monospace";
        tpCtx.fillStyle = isLight ? "#059669" : "#34d399";
        while (sLeg.length > 14 && tpCtx.measureText(sLeg).width > gw) {
          sLeg = `${sLeg.slice(0, -4)}...`;
        }
        tpCtx.fillText(sLeg, gx, gy - 7);
      } else if (tpCurveLen > 0) {
        // Load-Sweep Curves: Target vs Incumbent A vs Incumbent B
        const denomSteps = Math.max(1, tpCurveLen - 1);
        let maxY = 1;
        for (let i = 0; i < tpCurveLen; i += 1) {
          const o = tpCurveOff + i * 4;
          maxY = Math.max(maxY, f32[o + 1], f32[o + 2], f32[o + 3]);
        }
        maxY *= 1.15;

        // Y-axis ticks
        tpCtx.font = "500 9px 'JetBrains Mono', monospace";
        tpCtx.fillStyle = isLight ? "#64748b" : "#94a3b8";
        tpCtx.textAlign = "right";
        tpCtx.fillText(maxY.toFixed(0), gx - 6, gy + 6);
        tpCtx.fillText((maxY * 0.5).toFixed(0), gx - 6, gy + gh * 0.5 + 3);
        tpCtx.fillText("0", gx - 6, gy + gh + 3);
        tpCtx.textAlign = "left";

        const drawCurve = (sIdx, color, width) => {
          tpCtx.strokeStyle = color;
          tpCtx.lineWidth = width;
          tpCtx.beginPath();
          for (let i = 0; i < tpCurveLen; i += 1) {
            const o = tpCurveOff + i * 4;
            const cx = gx + (i / denomSteps) * gw;
            const cy = gy + gh - (f32[o + sIdx] / maxY) * gh;
            if (i === 0) tpCtx.moveTo(cx, cy);
            else tpCtx.lineTo(cx, cy);
          }
          tpCtx.stroke();
        };
        drawCurve(3, isLight ? "#dc2626" : "#f87171", 1.8);
        drawCurve(2, isLight ? "#d97706" : "#fbbf24", 1.8);
        drawCurve(1, isLight ? "#0284c7" : "#00e5ff", 2.5);

        // Current Load Marker Line
        const curX = gx + ((Math.max(0.15, Math.min(1, loadVal)) - 0.15) / 0.85) * gw;
        tpCtx.save();
        tpCtx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.35)" : "rgba(226, 232, 240, 0.35)";
        tpCtx.setLineDash([3, 3]);
        tpCtx.beginPath();
        tpCtx.moveTo(curX, gy);
        tpCtx.lineTo(curX, gy + gh);
        tpCtx.stroke();
        tpCtx.restore();

        // X-axis load labels
        for (let i = 0; i < tpCurveLen; i += 1) {
          const o = tpCurveOff + i * 4;
          const cx = gx + (i / denomSteps) * gw;
          tpCtx.textAlign = "center";
          tpCtx.fillStyle = isLight ? "#64748b" : "#94a3b8";
          tpCtx.fillText(`${Math.round(f32[o])}%`, cx, gy + gh + 14);
        }
        tpCtx.textAlign = "left";
      }

      if (meta && meta.watermark) {
        tpCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        tpCtx.fillStyle = isLight ? "rgba(15, 23, 42, 0.24)" : "rgba(148, 163, 184, 0.24)";
        tpCtx.textAlign = "right";
        tpCtx.fillText(meta.watermark, tcw - 12, chartY - 6);
        tpCtx.textAlign = "left";
      }
      tpCtx.restore();

      // Update live throughput KPI tiles (sorted min..max efficiency range)
      const setTp = (id, txt) => {
        const node = document.getElementById(id);
        if (node) node.textContent = txt;
      };
      const multA = f32[tpMetricOff + 12];
      const multB = f32[tpMetricOff + 13];
      const effLo = Math.min(f32[tpMetricOff + 14], f32[tpMetricOff + 15]);
      const effHi = Math.max(f32[tpMetricOff + 14], f32[tpMetricOff + 15]);
      const dropped = Math.round(f32[tpMetricOff + 19]);

      setTp("tpKpiGoodput", `${laneGps[0].toFixed(1)} ${unit}`);
      setTp("tpKpiGoodputSub", `${multA.toFixed(1)}× vs Incumbent A · ${multB.toFixed(1)}× vs Incumbent B`);
      setTp("tpKpiEff", Math.abs(effHi - effLo) < 0.15 ? `${effHi.toFixed(1)}×` : `${effLo.toFixed(1)}× – ${effHi.toFixed(1)}×`);
      setTp("tpKpiEffSub", `${laneEffs[0].toFixed(1)} ${effUnit} (host + PUE included)`);
      setTp("tpKpiOvh", `${laneOvhs[0].toFixed(0)}% vs ${laneOvhs[1].toFixed(0)}%`);
      setTp("tpKpiOvhSub", `0 drops on target · ${dropped} legacy contention stalls`);
    };

    // Site-Sizing, 3-Year TCO & 2-Node Coupled Thermal Calculator Setup
    const szCanvas = document.getElementById("szCanvas");
    const szCtx = szCanvas ? szCanvas.getContext("2d") : null;
    const hasSzWasm = Boolean(
      sil &&
      szCtx &&
      typeof wasm.sz_compute === "function" &&
      typeof wasm.sz_metrics_ptr === "function" &&
      typeof wasm.sz_therm_ptr === "function"
    );

    let szw = 960;
    let szh = 280;
    const fitSzCanvas = () => {
      if (!szCanvas || !szCtx) return;
      const rect = szCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      szw = Math.max(320, Math.floor(rect.width || 960));
      szh = Math.max(240, Math.floor(rect.height || 280));
      szCanvas.width = Math.floor(szw * dpr);
      szCanvas.height = Math.floor(szh * dpr);
      szCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    let szSites = 5;
    let szPue = 1.35;
    let szAmb = 27;
    let szKwh = 0.14;
    let szTierIdx = 1;
    let szIncIdx = 0;

    const szMetricOff = hasSzWasm ? (wasm.sz_metrics_ptr() >>> 2) : 0;
    const szThermOff = hasSzWasm ? (wasm.sz_therm_ptr() >>> 2) : 0;
    const szThermLen = hasSzWasm ? wasm.sz_therm_len() : 0;

    const paintSizing = () => {
      if (!hasSzWasm || !szCtx) return;
      wasm.sz_compute(szSites, szPue, szAmb, szKwh, szTierIdx, szIncIdx);
      const f32 = new Float32Array(mem.buffer);
      const isLight = prefs.theme === "light";

      const fmtMoney = (v) => {
        const av = Math.abs(v);
        const sign = v < 0 ? "-" : "";
        if (av >= 1000000) return `${sign}$${(av / 1000000).toFixed(2)}M`;
        if (av >= 1000) return `${sign}$${Math.round(av / 1000).toLocaleString("en-US")}K`;
        return `${sign}$${Math.round(av)}`;
      };

      const setSz = (id, txt) => {
        const node = document.getElementById(id);
        if (node) node.textContent = txt;
      };

      const cutPct = f32[szMetricOff + 8];
      const mwhSaved = f32[szMetricOff + 9];
      const tonsSaved = f32[szMetricOff + 11];
      const co2Saved = f32[szMetricOff + 12];
      const usdSaved = f32[szMetricOff + 13];
      const tt3yr = f32[szMetricOff + 14];
      const inc3yr = f32[szMetricOff + 15];
      const ratio = f32[szMetricOff + 16];
      const payback = f32[szMetricOff + 17];
      const ttPeak = f32[szMetricOff + 18];
      const incPeak = f32[szMetricOff + 19];
      const tMax = f32[szMetricOff + 20];
      const headroom = f32[szMetricOff + 21];
      const ashStatus = Math.round(f32[szMetricOff + 22]);
      const netSav = f32[szMetricOff + 23];

      setSz("szKpiTco", `${ratio.toFixed(2)}× (${fmtMoney(tt3yr)})`);
      setSz("szKpiTcoSub", `vs. ${fmtMoney(inc3yr)} incumbent (${szSites} site${szSites > 1 ? "s" : ""})`);
      setSz("szKpiPayback", `${payback.toFixed(1)} mo`);
      setSz("szKpiPaybackSub", netSav >= 0 ? `Net 3-yr savings: ${fmtMoney(netSav)}` : `3-yr delta: ${fmtMoney(netSav)} (efficiency ROI)`);
      setSz("szKpiPower", cutPct >= 0 ? `-${Math.round(cutPct)}% (${mwhSaved.toFixed(1)} MWh/yr)` : `Multi-Zone (${mwhSaved.toFixed(1)} MWh/yr)`);
      setSz("szKpiPowerSub", `${fmtMoney(usdSaved)}/yr power · ${co2Saved.toFixed(1)} tCO2e/yr`);
      setSz("szKpiThermal", `${ttPeak.toFixed(1)} °C / ${tMax.toFixed(0)} °C`);
      setSz("szKpiThermalSub", `+${headroom.toFixed(1)} °C headroom · ${tonsSaved.toFixed(2)} cooling tons saved`);

      const badge = document.getElementById("szAshraeBadge");
      if (badge) {
        if (ashStatus === 2) {
          badge.textContent = `ASHRAE DERATE (${ttPeak.toFixed(1)}°C > ${tMax.toFixed(0)}°C)`;
          badge.className = "status-badge status-badge-fail";
        } else if (ashStatus === 1) {
          badge.textContent = `ASHRAE CAUTION (+${headroom.toFixed(1)}°C margin)`;
          badge.className = "status-badge status-badge-warn";
        } else {
          badge.textContent = `ASHRAE PASS (+${headroom.toFixed(1)}°C headroom)`;
          badge.className = "status-badge";
        }
      }

      // Draw 2-Node Coupled Thermal Step-Response Canvas
      szCtx.clearRect(0, 0, szw, szh);
      szCtx.fillStyle = isLight ? "rgba(248, 250, 252, 0.96)" : "rgba(5, 10, 19, 0.96)";
      szCtx.fillRect(0, 0, szw, szh);

      const padL = 52;
      const padR = 20;
      const padT = 34;
      const padB = 34;
      const gw = Math.max(120, szw - padL - padR);
      const gh = Math.max(80, szh - padT - padB);

      const curTier = (sil.tt_tiers || [])[szTierIdx] || {};
      const curInc = (sil.incumbents || [])[szIncIdx] || {};

      szCtx.font = "600 10.5px 'JetBrains Mono', monospace";
      szCtx.fillStyle = isLight ? "#334155" : "#cbd5e1";
      szCtx.fillText(
        `2-NODE COUPLED THERMAL STEP RESPONSE (AMBIENT ${szAmb}°C · 112% BURST) · CYAN=${curTier.name || "TARGET"} · RED=${curInc.arch_tag || "INCUMBENT"}`,
        14,
        20
      );

      let maxC = Math.max(tMax + 10, incPeak + 8, ttPeak + 8, 95);
      const minC = Math.max(10, szAmb - 4);
      const mapY = (c) => padT + gh - ((c - minC) / Math.max(1, maxC - minC)) * gh;

      // Grid lines
      szCtx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.12)";
      szCtx.lineWidth = 1;
      for (let g = 0; g <= 4; g += 1) {
        const cVal = minC + ((maxC - minC) * g) / 4;
        const y = mapY(cVal);
        szCtx.beginPath();
        szCtx.moveTo(padL, y);
        szCtx.lineTo(padL + gw, y);
        szCtx.stroke();
        szCtx.font = "500 9.5px 'JetBrains Mono', monospace";
        szCtx.fillStyle = isLight ? "#64748b" : "#94a3b8";
        szCtx.textAlign = "right";
        szCtx.fillText(`${Math.round(cVal)}°C`, padL - 6, y + 3);
      }
      szCtx.textAlign = "left";

      // T_max thermal ceiling dashed line
      const yMax = mapY(tMax);
      szCtx.save();
      szCtx.strokeStyle = "#f59e0b";
      szCtx.setLineDash([5, 4]);
      szCtx.lineWidth = 1.4;
      szCtx.beginPath();
      szCtx.moveTo(padL, yMax);
      szCtx.lineTo(padL + gw, yMax);
      szCtx.stroke();
      szCtx.font = "600 9.5px 'JetBrains Mono', monospace";
      szCtx.fillStyle = "#f59e0b";
      szCtx.fillText(`T_max ${tMax.toFixed(0)}°C`, padL + 6, yMax - 5);
      szCtx.restore();

      const steps = Math.max(1, szThermLen - 1);
      const plotTrace = (colIdx, color, lw) => {
        szCtx.strokeStyle = color;
        szCtx.lineWidth = lw;
        szCtx.beginPath();
        for (let i = 0; i < szThermLen; i += 1) {
          const o = szThermOff + i * 4;
          const x = padL + (i / steps) * gw;
          const y = mapY(f32[o + colIdx]);
          if (i === 0) szCtx.moveTo(x, y);
          else szCtx.lineTo(x, y);
        }
        szCtx.stroke();
      };
      plotTrace(2, isLight ? "#dc2626" : "#f87171", 2.0);
      plotTrace(1, isLight ? "#0284c7" : "#00e5ff", 2.6);

      // X-axis time labels (0s .. 600s)
      szCtx.font = "500 9.5px 'JetBrains Mono', monospace";
      szCtx.fillStyle = isLight ? "#64748b" : "#94a3b8";
      szCtx.textAlign = "center";
      [0, 150, 300, 450, 600].forEach((sec) => {
        const x = padL + (sec / 600) * gw;
        szCtx.fillText(`${sec}s`, x, padT + gh + 16);
      });
      szCtx.textAlign = "left";

      if (meta && meta.watermark) {
        szCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        szCtx.fillStyle = isLight ? "rgba(15, 23, 42, 0.24)" : "rgba(148, 163, 184, 0.24)";
        szCtx.textAlign = "right";
        szCtx.fillText(meta.watermark, szw - 12, padT + gh - 6);
        szCtx.textAlign = "left";
      }
    };

    if (hasSzWasm) {
      fitSzCanvas();
      const wireSlider = (id, valId, initVal, fmt, onChange) => {
        const inp = document.getElementById(id);
        const out = document.getElementById(valId);
        if (!inp) return;
        inp.value = String(initVal);
        if (out) out.textContent = fmt(initVal);
        inp.oninput = () => {
          const v = Number(inp.value);
          if (out) out.textContent = fmt(v);
          onChange(v);
          paintSizing();
        };
      };
      wireSlider("szSitesSlider", "szSitesVal", szSites, (v) => `${v} site${v > 1 ? "s" : ""}`, (v) => { szSites = v; });
      wireSlider("szPueSlider", "szPueVal", szPue, (v) => v.toFixed(2), (v) => { szPue = v; });
      wireSlider("szAmbSlider", "szAmbVal", szAmb, (v) => `${v} °C`, (v) => { szAmb = v; });
      wireSlider("szKwhSlider", "szKwhVal", szKwh, (v) => `$${v.toFixed(2)}`, (v) => { szKwh = v; });

      const szTierBox = document.getElementById("szTierBtns");
      if (szTierBox) {
        clearChildren(szTierBox);
        (sil.tt_tiers || []).forEach((tier, idx) => {
          const b = el("button", idx === szTierIdx ? "ctrl-btn is-active" : "ctrl-btn", tier.name);
          b.type = "button";
          b.onclick = () => {
            szTierIdx = idx;
            szTierBox.querySelectorAll("button").forEach((o) => o.classList.remove("is-active"));
            b.classList.add("is-active");
            paintSizing();
          };
          szTierBox.appendChild(b);
        });
      }

      const szIncBox = document.getElementById("szIncBtns");
      if (szIncBox) {
        clearChildren(szIncBox);
        (sil.incumbents || []).forEach((inc, idx) => {
          const b = el("button", idx === szIncIdx ? "ctrl-btn is-active" : "ctrl-btn", inc.name);
          b.type = "button";
          b.onclick = () => {
            szIncIdx = idx;
            szIncBox.querySelectorAll("button").forEach((o) => o.classList.remove("is-active"));
            b.classList.add("is-active");
            paintSizing();
          };
          szIncBox.appendChild(b);
        });
      }

      paintSizing();
    }

    // === Bespoke Mechanism-of-Action Interactive WASM Lab (14 Domain-Native Renderers) ===
    const labCfg = briefing.lab || null;
    const hasLabWasm = Boolean(labCfg && typeof wasm.lab_metrics_ptr === "function" && typeof wasm.lab_grid_ptr === "function");
    const labCanvas = document.getElementById("labCanvas");
    const labCtx = labCanvas ? labCanvas.getContext("2d") : null;
    let labW = 960;
    let labH = 360;
    const fitLabCanvas = () => {
      if (!labCanvas || !labCtx) return;
      const rect = labCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      labW = Math.max(320, Math.floor(rect.width || 960));
      labH = Math.max(300, Math.floor(rect.height || 360));
      labCanvas.width = Math.floor(labW * dpr);
      labCanvas.height = Math.floor(labH * dpr);
      labCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    let labMOff = 0;
    let labGOff = 0;
    const labKpiEls = [];
    // Rolling 4.0s spike raster history fed directly from Rust WASM LIF neuron fires
    const RASTER_WINDOW_SEC = 4.0;
    const prevLifSpk = new Float32Array(32);
    let rasterEvents = [];
    let rasterClockSec = 0;
    let lastRasterPerfMs = 0;
    const resetRasterHistory = () => {
      rasterEvents = [];
      prevLifSpk.fill(0);
      rasterClockSec = 0;
      lastRasterPerfMs = 0;
    };
    if (hasLabWasm) {
      labMOff = wasm.lab_metrics_ptr() >>> 2;
      labGOff = wasm.lab_grid_ptr() >>> 2;
      fitLabCanvas();

      const setLabTxt = (id, v) => { const n = document.getElementById(id); if (n && v) n.textContent = v; };
      setLabTxt("labKicker", labCfg.kicker);
      setLabTxt("labTitle", labCfg.title);
      setLabTxt("labSummary", labCfg.summary);

      const labActBox = document.getElementById("labActions");
      if (labActBox) {
        clearChildren(labActBox);
        (labCfg.actions || []).forEach((ac) => {
          const b = el("button", "ctrl-btn ctrl-btn-inject", ac.label);
          b.type = "button";
          b.onclick = () => {
            wasm.lab_action(ac.id);
            if (simPaused) {
              wasm.step(0.016);
              if (repaintSimOnce) repaintSimOnce();
            }
          };
          labActBox.appendChild(b);
        });
      }

      const labSlBox = document.getElementById("labSliders");
      if (labSlBox) {
        clearChildren(labSlBox);
        (labCfg.sliders || []).forEach((sl) => {
          const wrap = el("div", "ctrl-slider-row");
          const head = el("div", "ctrl-slider-head");
          const lbl = el("label", "", sl.label);
          const inpId = `labSlider_${sl.id}`;
          lbl.htmlFor = inpId;
          const vSp = el("span", "ctrl-slider-val", `${sl.default}${sl.unit || ""}`);
          head.appendChild(lbl);
          head.appendChild(vSp);
          const inp = document.createElement("input");
          inp.type = "range";
          inp.id = inpId;
          inp.min = "5";
          inp.max = "100";
          inp.step = "1";
          inp.value = String(sl.default);
          inp.oninput = () => {
            const pct = Number(inp.value);
            vSp.textContent = `${pct}${sl.unit || ""}`;
            wasm.lab_set_param(sl.id, pct / 100);
          };
          wrap.appendChild(head);
          wrap.appendChild(inp);
          labSlBox.appendChild(wrap);
        });
      }

      const labResetBtn = document.getElementById("labResetBtn");
      if (labResetBtn) {
        labResetBtn.onclick = () => {
          resetRasterHistory();
          wasm.lab_reset((Date.now() ^ (briefing.web_index * 3571)) >>> 0);
          if (repaintSimOnce) repaintSimOnce();
        };
      }

      const labKpiBox = document.getElementById("labKpis");
      if (labKpiBox) {
        clearChildren(labKpiBox);
        (labCfg.kpis || []).forEach((kp) => {
          const tile = el("div", "econ-tile");
          const valEl = el("div", "econ-tile-val", "--");
          const subEl = el("div", "econ-tile-lbl", kp.label);
          tile.appendChild(valEl);
          tile.appendChild(subEl);
          labKpiBox.appendChild(tile);
          labKpiEls.push({ kp, valEl, subEl });
        });
      }
    }

    const paintBespokeLab = (f32, isLight) => {
      if (!hasLabWasm || !labCtx) return;
      const c = labCtx;
      const W = labW;
      const H = labH;
      const rMode = labCfg.renderer || "orderbook";
      const bg = isLight ? "#f4f7fc" : "#040811";
      const gridCol = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.10)";
      const txtCol = isLight ? "#1e293b" : "#cbd5e1";
      const mutedCol = isLight ? "#64748b" : "#94a3b8";
      const cyan = isLight ? "#0284c7" : "#00e5ff";
      const green = isLight ? "#059669" : "#34d399";
      const red = isLight ? "#dc2626" : "#f87171";
      const amber = isLight ? "#d97706" : "#fbbf24";
      const purple = isLight ? "#7c3aed" : "#a855f7";

      const drawBox = (x, y, w, h, r) => {
        c.beginPath();
        if (typeof c.roundRect === "function") c.roundRect(x, y, w, h, r);
        else c.rect(x, y, w, h);
      };

      c.clearRect(0, 0, W, H);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      c.font = "600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace";

      if (rMode === "orderbook") {
        // 01: ZeroGhost L2 Order Book (left) + Ghost PnL Bleed Trace (right)
        const midX = W * 0.52;
        c.fillStyle = cyan;
        c.fillText("L2 BID / ASK DEPTH (12 LEVELS · ±150 NS HOLD GUARD)", 16, 22);
        c.fillStyle = red;
        c.fillText("CUMULATIVE GHOST-FILL PNL BLEED ($K · LEGACY VS GUARD)", midX + 14, 22);
        for (let i = 0; i < 12; i += 1) {
          const o = labGOff + i * 4;
          const price = f32[o];
          const bid = f32[o + 1];
          const ask = f32[o + 2];
          const cPend = f32[o + 3];
          const y = 36 + i * ((H - 52) / 12);
          const barH = Math.max(10, (H - 52) / 12 - 5);
          const qty = bid > 0 ? bid : ask;
          const bw = Math.min(midX - 135, (qty / 420) * (midX - 135));
          c.fillStyle = cPend > 0.2 ? amber : bid > 0 ? "rgba(16,185,129,0.55)" : "rgba(239,68,68,0.55)";
          c.fillRect(88, y, bw, barH);
          c.fillStyle = txtCol;
          c.fillText(price.toFixed(2), 18, y + barH - 2);
          c.fillStyle = mutedCol;
          c.fillText(`${Math.round(qty)}`, 94 + bw, y + barH - 2);
          if (cPend > 0.2) {
            c.fillStyle = amber;
            c.fillText("CANCEL PRIORITY", midX - 118, y + barH - 2);
          }
        }
        // Right pane: 64-pt cumulative ghost PnL trace with Y-axis ticks & gridlines
        const gx = midX + 52;
        const gw = W - gx - 18;
        const gy = 40;
        const gh = H - 64;
        c.fillStyle = isLight ? "rgba(15,23,42,0.03)" : "rgba(5,10,18,0.55)";
        c.fillRect(gx, gy, gw, gh);
        let maxPnl = 100;
        for (let i = 0; i < 64; i += 1) maxPnl = Math.max(maxPnl, f32[labGOff + 144 + i]);
        c.font = "500 9px 'JetBrains Mono', monospace";
        [0, 0.5, 1.0].forEach((f) => {
          const ly = gy + gh - f * (gh - 16) - 4;
          c.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.12)";
          c.beginPath(); c.moveTo(gx, ly); c.lineTo(gx + gw, ly); c.stroke();
          c.fillStyle = mutedCol;
          c.fillText(`$${Math.round(f * maxPnl)}K`, midX + 12, ly + 3);
        });
        c.strokeStyle = gridCol;
        c.strokeRect(gx, gy, gw, gh);
        c.strokeStyle = red;
        c.lineWidth = 2.2;
        c.beginPath();
        for (let i = 0; i < 64; i += 1) {
          const px = gx + (i / 63) * gw;
          const py = gy + gh - (f32[labGOff + 144 + i] / maxPnl) * (gh - 16) - 4;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
        // ZeroGhost flat $0 line
        c.strokeStyle = green;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(gx, gy + gh - 4);
        c.lineTo(gx + gw, gy + gh - 4);
        c.stroke();
        c.font = "600 10px 'JetBrains Mono', monospace";
        c.fillStyle = green;
        c.fillText("PROTECTED: $0.0K GHOST BLEED", gx + 10, gy + gh - 12);
      } else if (rMode === "waterfall") {
        // 02: VetoWall Wire-Speed Egress Packet Waterfall
        const gateX = W * 0.68;
        c.fillStyle = cyan;
        c.fillText("LIVE WIRE-SPEED EGRESS PACKET WATERFALL (BENIGN TLS VS EXFIL / C2)", 16, 22);
        for (let r = 0; r < 6; r += 1) {
          const ly = 44 + r * ((H - 68) / 6);
          c.strokeStyle = gridCol;
          c.beginPath(); c.moveTo(16, ly + 12); c.lineTo(W - 16, ly + 12); c.stroke();
        }
        c.strokeStyle = cyan;
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(gateX, 34); c.lineTo(gateX, H - 20); c.stroke();
        c.fillStyle = cyan;
        c.fillText("PRE-EGRESS VETO + OPTICAL TAP", gateX - 88, H - 6);
        for (let i = 0; i < 20; i += 1) {
          const o = labGOff + i * 8;
          if (f32[o + 7] < 0.5) continue;
          const px = 20 + f32[o] * (W - 44);
          const py = 36 + f32[o + 1] * (H - 72);
          const kind = Math.round(f32[o + 2]);
          const asSt = Math.round(f32[o + 4]);
          const isMal = kind > 0;
          c.fillStyle = !isMal ? green : asSt === 1 ? amber : red;
          drawBox(px - 22, py - 9, 44, 18, 4);
          c.fill();
          c.fillStyle = "#040811";
          c.fillText(!isMal ? "TLS" : asSt === 1 ? "VETO" : kind === 2 ? "EXFIL" : "C2", px - 15, py + 3);
        }
      } else if (rMode === "matrix") {
        // 03: ClearCausal 4x4 Multi-Bank DvP Clearing Matrix (full-width balanced layout)
        const banks = ["FEDWIRE", "CLS FX", "CHIPS", "CCP"];
        c.fillStyle = cyan;
        c.fillText("4×4 ATOMIC MULTI-VENUE DvP CLEARING MATRIX (GROSS → 86% NETTED)", 16, 22);
        const ox = 104;
        const oy = 56;
        const cellW = Math.max(120, (W - ox - 20) / 4);
        const cellH = (H - 84) / 4;
        for (let r = 0; r < 4; r += 1) {
          c.fillStyle = mutedCol;
          c.fillText(banks[r], 18, oy + r * cellH + cellH * 0.55);
          c.fillText(banks[r], ox + r * cellW + 14, 44);
          for (let col = 0; col < 4; col += 1) {
            const idx = r * 4 + col;
            const o = labGOff + idx * 6;
            const x = ox + col * cellW;
            const y = oy + r * cellH;
            const gross = f32[o];
            const net = f32[o + 1];
            const risk = f32[o + 2];
            c.fillStyle = r === col ? gridCol : risk > 0.5 ? "rgba(245,158,11,0.22)" : "rgba(0,229,255,0.10)";
            c.strokeStyle = risk > 0.5 ? amber : gridCol;
            c.lineWidth = 1.2;
            c.fillRect(x + 3, y + 3, cellW - 6, cellH - 6);
            c.strokeRect(x + 3, y + 3, cellW - 6, cellH - 6);
            if (r !== col) {
              c.fillStyle = txtCol;
              c.fillText(`G:$${gross.toFixed(0)}M`, x + 10, y + 22);
              c.fillStyle = risk > 0.5 ? amber : green;
              c.fillText(risk > 0.5 ? "ATOMIC ROLLBACK" : `NET:$${net.toFixed(1)}M`, x + 10, y + 39);
            }
          }
        }
      } else if (rMode === "waveform") {
        // 04: VoltMesh 60.00 Hz Dual Frequency Oscillograph + 8 Feeder Voltage Bars
        const splitX = W * 0.62;
        c.fillStyle = cyan;
        c.fillText("60.00 HZ MICROGRID FREQUENCY (RED=LEGACY PLC · CYAN=EVENT DISPATCH)", 16, 22);
        c.fillStyle = green;
        c.fillText("8 DER FEEDER Vpu", splitX + 16, 22);
        const gx = 52;
        const gy = 38;
        const gw = splitX - gx - 12;
        const gh = H - 56;
        c.strokeStyle = gridCol;
        c.strokeRect(gx, gy, gw, gh);
        const midY = gy + gh * 0.5;
        c.font = "500 9px 'JetBrains Mono', monospace";
        c.fillStyle = amber;
        c.fillText("60.5Hz", 10, midY - gh * 0.34 + 3);
        c.fillText("59.5Hz", 10, midY + gh * 0.34 + 3);
        c.fillStyle = mutedCol;
        c.fillText("60.0Hz", 10, midY + 3);
        c.strokeStyle = amber;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(gx, midY - gh * 0.34); c.lineTo(gx + gw, midY - gh * 0.34);
        c.moveTo(gx, midY + gh * 0.34); c.lineTo(gx + gw, midY + gh * 0.34);
        c.stroke();
        c.setLineDash([]);
        // Legacy trace (0..64)
        c.strokeStyle = red;
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i < 64; i += 1) {
          const px = gx + (i / 63) * gw;
          const py = midY - (f32[labGOff + i] / 0.8) * (gh * 0.44);
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
        // VoltMesh trace (64..128)
        c.strokeStyle = cyan;
        c.lineWidth = 2.4;
        c.beginPath();
        for (let i = 0; i < 64; i += 1) {
          const px = gx + (i / 63) * gw;
          const py = midY - (f32[labGOff + 64 + i] / 0.8) * (gh * 0.44);
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
        // Right: 8 DER feeder bars
        const bx0 = splitX + 16;
        const bw = (W - bx0 - 20) / 8;
        for (let i = 0; i < 8; i += 1) {
          const o = labGOff + 128 + i * 8;
          const vLeg = f32[o + 3];
          const vAs = f32[o + 4];
          const x = bx0 + i * bw;
          const hL = Math.max(12, ((vLeg - 0.85) / 0.30) * (gh - 24));
          const hA = Math.max(12, ((vAs - 0.85) / 0.30) * (gh - 24));
          c.fillStyle = "rgba(248,113,113,0.45)";
          c.fillRect(x + 2, gy + gh - hL, bw * 0.4, hL);
          c.fillStyle = green;
          c.fillRect(x + bw * 0.46, gy + gh - hA, bw * 0.4, hA);
          c.fillStyle = mutedCol;
          c.fillText(`F${i + 1}`, x + 4, gy + gh + 12);
        }
      } else if (rMode === "raster") {
        // 05: NeuroPulse 32 LIF Membrane Potentials + Full 4-Second Scrolling Spike Raster
        const splitX = Math.floor(W * 0.44);
        const topY = 40;
        const botPad = 30;
        const plotH = Math.max(120, H - topY - botPad);
        const baseY = topY + plotH;

        // Advance raster clock smoothly in sync with simulation frames
        const nowMs = performance.now();
        if (lastRasterPerfMs === 0) lastRasterPerfMs = nowMs;
        const rawDt = Math.max(0, Math.min(0.08, (nowMs - lastRasterPerfMs) / 1000));
        lastRasterPerfMs = nowMs;
        if (!simPaused) {
          rasterClockSec += rawDt;
          // Detect whether WASM burst flash is active from recent ring entries
          let burstActive = false;
          for (let j = 0; j < 32; j += 1) {
            const ro = labGOff + 128 + j * 4;
            if (f32[ro + 3] > 0.5 && f32[ro] > 0.94 && f32[ro + 2] > 0.5) {
              burstActive = true;
              break;
            }
          }
          // Capture every fresh Rust WASM neuron threshold crossing
          for (let i = 0; i < 32; i += 1) {
            const spk = f32[labGOff + i * 4 + 1];
            if ((spk > 0.88 && prevLifSpk[i] <= 0.88) || spk > prevLifSpk[i] + 0.18) {
              rasterEvents.push({ t: rasterClockSec, n: i, burst: burstActive });
            }
            prevLifSpk[i] = spk;
          }
          const cutoff = rasterClockSec - RASTER_WINDOW_SEC;
          while (rasterEvents.length > 0 && (rasterEvents[0].t < cutoff || rasterEvents.length > 640)) {
            rasterEvents.shift();
          }
        }

        // ---- LEFT PANEL: 32 LIF Membrane Potentials ----
        const lx = 34;
        const lw = Math.max(120, splitX - lx - 18);
        c.font = "600 10.5px 'JetBrains Mono', monospace";
        c.fillStyle = cyan;
        c.fillText("32 LIF MEMBRANE POTENTIALS", 14, 21);
        c.font = "500 9.5px 'JetBrains Mono', monospace";
        c.fillStyle = mutedCol;
        c.fillText("Vth = 1.0", lx + lw - 52, 21);

        // Inset panel background & horizontal guides (0.0, 0.5, 1.0)
        c.fillStyle = isLight ? "rgba(15,23,42,0.03)" : "rgba(15,23,42,0.34)";
        c.fillRect(lx, topY, lw, plotH);
        c.strokeStyle = gridCol;
        c.lineWidth = 1;
        c.strokeRect(lx, topY, lw, plotH);

        // Midpoint guide (0.5)
        const midY = topY + plotH * 0.5;
        c.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.12)";
        c.beginPath(); c.moveTo(lx, midY); c.lineTo(lx + lw, midY); c.stroke();

        // Threshold dashed line (1.0)
        const thY = topY + 6;
        c.strokeStyle = "rgba(245,158,11,0.55)";
        c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(lx, thY); c.lineTo(lx + lw, thY); c.stroke();
        c.setLineDash([]);

        // Left Y-axis labels
        c.font = "500 9px 'JetBrains Mono', monospace";
        c.fillStyle = amber;
        c.fillText("Vth", 10, thY + 3);
        c.fillStyle = mutedCol;
        c.fillText("0.5", 10, midY + 3);
        c.fillText("0.0", 10, baseY);

        // 32 membrane bars
        const barAreaH = plotH - 8;
        const bw = (lw - 8) / 32;
        for (let i = 0; i < 32; i += 1) {
          const o = labGOff + i * 4;
          const v = Math.max(0, Math.min(1, f32[o]));
          const spk = f32[o + 1];
          const x = lx + 4 + i * bw;
          const w = Math.max(2, bw - 2);
          c.fillStyle = isLight ? "rgba(15,23,42,0.06)" : "rgba(148,163,184,0.07)";
          c.fillRect(x, topY + 6, w, barAreaH);
          const bh = Math.max(1.5, v * barAreaH);
          const isFiring = spk > 0.25;
          c.fillStyle = isFiring ? amber : cyan;
          c.fillRect(x, baseY - bh, w, bh);
          if (isFiring) {
            c.fillStyle = "rgba(251,191,36,0.9)";
            c.fillRect(x, topY + 4, w, 3);
          }
        }
        // Left X-axis neuron labels
        c.fillStyle = mutedCol;
        c.font = "500 9px 'JetBrains Mono', monospace";
        [0, 8, 16, 24, 31].forEach((nIdx) => {
          const nx = lx + 4 + nIdx * bw;
          const lbl = `N${nIdx}`;
          c.fillText(lbl, Math.min(lx + lw - 18, nx), baseY + 14);
        });

        // ---- RIGHT PANEL: Clean 4.0-Second Scrolling Spike Raster ----
        const rPanelX = splitX + 10;
        const rx = rPanelX + 30;
        const rw = Math.max(160, W - rx - 16);

        // Header title + right-aligned compact legend (zero overlap)
        c.font = "600 10.5px 'JetBrains Mono', monospace";
        c.fillStyle = green;
        c.fillText("EVENT-DRIVEN SPIKE RASTER", rPanelX, 21);

        c.font = "500 9.5px 'JetBrains Mono', monospace";
        const winCount = rasterEvents.length;
        const statLbl = `${winCount} spikes / 4s`;
        const statW = c.measureText(statLbl).width;
        const legRight = rx + rw;
        c.fillStyle = mutedCol;
        c.fillText(statLbl, legRight - statW, 21);

        if (rw > 360) {
          const burstX = legRight - statW - 96;
          c.fillStyle = amber;
          c.fillRect(burstX, 13, 6, 9);
          c.fillStyle = txtCol;
          c.fillText("Burst", burstX + 10, 21);

          const causX = burstX - 74;
          c.fillStyle = green;
          c.fillRect(causX, 13, 6, 9);
          c.fillStyle = txtCol;
          c.fillText("Causal", causX + 10, 21);
        }

        // Raster inset background & subtle 8-neuron alternating row bands
        c.fillStyle = isLight ? "rgba(15,23,42,0.03)" : "rgba(5,10,18,0.62)";
        c.fillRect(rx, topY, rw, plotH);
        const rowH = plotH / 32;
        for (let b = 0; b < 4; b += 1) {
          if (b % 2 === 1) {
            c.fillStyle = isLight ? "rgba(15,23,42,0.025)" : "rgba(148,163,184,0.035)";
            c.fillRect(rx, topY + b * 8 * rowH, rw, 8 * rowH);
          }
        }

        // Horizontal neuron lane gridlines + Y-axis labels (N0..N31)
        c.font = "500 9px 'JetBrains Mono', monospace";
        [0, 8, 16, 24, 31].forEach((nIdx) => {
          const gy = topY + (nIdx + 0.5) * rowH;
          c.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.11)";
          c.beginPath(); c.moveTo(rx, gy); c.lineTo(rx + rw, gy); c.stroke();
          c.fillStyle = mutedCol;
          c.fillText(`N${nIdx}`, rPanelX + 2, gy + 3);
        });

        // Vertical time-axis gridlines (-4s, -3s, -2s, -1s, NOW)
        const timeTicks = [
          { frac: 0.0, lbl: "-4s" },
          { frac: 0.25, lbl: "-3s" },
          { frac: 0.5, lbl: "-2s" },
          { frac: 0.75, lbl: "-1s" },
          { frac: 1.0, lbl: "NOW" },
        ];
        timeTicks.forEach((tk) => {
          const tx = rx + tk.frac * rw;
          if (tk.frac > 0 && tk.frac < 1) {
            c.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.12)";
            c.setLineDash([3, 4]);
            c.beginPath(); c.moveTo(tx, topY); c.lineTo(tx, baseY); c.stroke();
            c.setLineDash([]);
          }
          c.fillStyle = tk.frac === 1.0 ? green : mutedCol;
          const tw = c.measureText(tk.lbl).width;
          const lxPos = tk.frac === 0 ? tx : (tk.frac === 1.0 ? tx - tw : tx - tw * 0.5);
          c.fillText(tk.lbl, lxPos, baseY + 14);
        });

        // Subtle live scanline on the NOW edge
        c.strokeStyle = "rgba(52,211,153,0.45)";
        c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(rx + rw - 1, topY); c.lineTo(rx + rw - 1, baseY); c.stroke();
        c.lineWidth = 1;

        // Draw crisp neuroscience vertical raster ticks across the full 4.0s window
        const tickH = Math.max(4.5, Math.min(7.5, rowH * 0.78));
        const tickW = 2.4;
        for (let i = 0; i < rasterEvents.length; i += 1) {
          const ev = rasterEvents[i];
          const age = rasterClockSec - ev.t;
          if (age < 0 || age > RASTER_WINDOW_SEC) continue;
          const frac = 1.0 - (age / RASTER_WINDOW_SEC);
          const px = rx + 3 + frac * (rw - 7);
          const py = topY + (ev.n + 0.5) * rowH;
          const alpha = 0.34 + 0.66 * frac;

          // Fresh spike soft glow (< 180 ms)
          if (age < 0.18) {
            c.fillStyle = ev.burst ? "rgba(245,158,11,0.28)" : "rgba(52,211,153,0.28)";
            c.fillRect(px - 2.5, py - tickH * 0.5 - 1.5, tickW + 5, tickH + 3);
          }
          c.fillStyle = ev.burst
            ? `rgba(245,158,11,${alpha.toFixed(2)})`
            : `rgba(52,211,153,${alpha.toFixed(2)})`;
          c.fillRect(px - tickW * 0.5, py - tickH * 0.5, tickW, tickH);
        }

        // Quiet-phase indicator when silent
        if (rasterEvents.length === 0) {
          c.fillStyle = mutedCol;
          c.font = "500 10px 'JetBrains Mono', monospace";
          const qMsg = "SPARSE SILENT PHASE — ZERO COMPUTE TRIGGERED";
          const qW = c.measureText(qMsg).width;
          c.fillText(qMsg, rx + (rw - qW) * 0.5, topY + plotH * 0.5 + 3);
        }

        // Crisp outer frame
        c.strokeStyle = gridCol;
        c.strokeRect(rx, topY, rw, plotH);
      } else if (rMode === "heatmap") {
        // 06: SparseFlux 8-Expert MoE Load & Token-Drop Eliminator
        c.fillStyle = cyan;
        c.fillText("8-EXPERT MoE ROUTING LOAD (RED=LEGACY OVERFLOW/DROPS · CYAN=CAUSAL ZERO-DROP)", 16, 22);
        const ox = 28;
        const oy = 42;
        const gw = W - 56;
        const gh = H - 78;
        const capY = oy + gh * 0.42; // 1.0 capacity ceiling
        const colW = gw / 8;
        for (let i = 0; i < 8; i += 1) {
          const o = labGOff + i * 12;
          const leg = f32[o];
          const asL = f32[o + 1];
          const x = ox + i * colW + 10;
          const w = colW * 0.34;
          const hLeg = Math.min(gh, (leg / 1.85) * gh);
          const hAs = Math.min(gh, (asL / 1.85) * gh);
          c.fillStyle = leg > 1.0 ? red : "rgba(248,113,113,0.5)";
          c.fillRect(x, oy + gh - hLeg, w, hLeg);
          c.fillStyle = cyan;
          c.fillRect(x + w + 6, oy + gh - hAs, w, hAs);
          c.fillStyle = txtCol;
          c.fillText(`EXP ${i}`, x + 4, oy + gh + 16);
        }
        // Draw ceiling dashed line & crisp pill badge ABOVE bars so no bar ever overlaps text
        c.strokeStyle = amber;
        c.lineWidth = 1.4;
        c.setLineDash([5, 4]);
        c.beginPath(); c.moveTo(ox, capY); c.lineTo(ox + gw, capY); c.stroke();
        c.setLineDash([]);
        c.lineWidth = 1;
        const capLbl = "EXPERT CAPACITY CEILING (1.0× — ABOVE = TOKEN DROPS)";
        c.font = "600 10px 'JetBrains Mono', monospace";
        const capW = c.measureText(capLbl).width + 14;
        c.fillStyle = isLight ? "rgba(255,255,255,0.92)" : "rgba(8,14,26,0.92)";
        c.fillRect(ox + gw - capW - 4, capY - 21, capW, 17);
        c.fillStyle = amber;
        c.fillText(capLbl, ox + gw - capW + 3, capY - 9);
      } else if (rMode === "arena") {
        // 07: KineticVeto 2D Autonomous Fleet CBF Safety-Barrier Arena
        c.fillStyle = cyan;
        c.fillText("2D AUTONOMOUS FLEET CBF SAFETY ARENA (RED=UNGUARDED · CYAN=CBF h(x)≥0 HALO)", 16, 22);
        const ax = 24;
        const ay = 34;
        const aw = W - 48;
        const ah = H - 48;
        c.strokeStyle = gridCol;
        c.strokeRect(ax, ay, aw, ah);
        // Obstacles
        for (let j = 0; j < 4; j += 1) {
          const oo = labGOff + 96 + j * 8;
          const ox = ax + f32[oo] * aw;
          const oy = ay + f32[oo + 1] * ah;
          const rad = f32[oo + 4] * Math.min(aw, ah);
          c.fillStyle = f32[oo + 5] > 0.2 ? "rgba(245,158,11,0.45)" : "rgba(239,68,68,0.28)";
          c.strokeStyle = amber;
          c.lineWidth = 1.6;
          c.beginPath(); c.arc(ox, oy, rad, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = amber;
          c.fillText("OBS", ox - 10, oy + 3);
        }
        // 6 robots (Legacy ghost + CBF-protected)
        for (let i = 0; i < 6; i += 1) {
          const o = labGOff + i * 12;
          const lx = ax + f32[o] * aw;
          const ly = ay + f32[o + 1] * ah;
          const rx = ax + f32[o + 2] * aw;
          const ry = ay + f32[o + 3] * ah;
          const breach = f32[o + 7] > 0.5;
          const rSafe = f32[o + 8] * Math.min(aw, ah);
          // Legacy ghost
          c.fillStyle = breach ? red : "rgba(248,113,113,0.45)";
          c.beginPath(); c.arc(lx, ly, 7, 0, Math.PI * 2); c.fill();
          // CBF halo
          c.strokeStyle = "rgba(0,229,255,0.45)";
          c.lineWidth = 1.3;
          c.beginPath(); c.arc(rx, ry, rSafe, 0, Math.PI * 2); c.stroke();
          // Protected robot
          c.fillStyle = cyan;
          c.beginPath(); c.arc(rx, ry, 8.5, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#040811";
          c.fillText(`R${i + 1}`, rx - 6, ry + 3);
        }
      } else if (rMode === "corridor") {
        // 08: FlowDeconflict Top-Down 4-Way Intersection / Port Corridor
        const half = W * 0.5;
        const drawRoad = (ox, w, title, col, isAs) => {
          c.fillStyle = col;
          c.fillText(title, ox + 12, 22);
          const cx = ox + w * 0.5;
          const cy = H * 0.54;
          const rw = 64;
          c.fillStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.12)";
          c.fillRect(ox + 16, cy - rw * 0.5, w - 32, rw);
          c.fillRect(cx - rw * 0.5, 34, rw, H - 48);
          c.strokeStyle = isAs ? cyan : red;
          c.strokeRect(cx - rw * 0.5, cy - rw * 0.5, rw, rw);
          for (let i = 0; i < 16; i += 1) {
            const o = labGOff + i * 8;
            const vx = ox + 16 + (isAs ? f32[o + 2] : f32[o]) * (w - 32);
            const vy = 34 + (isAs ? f32[o + 3] : f32[o + 1]) * (H - 48);
            const emerg = f32[o + 5] > 0.5;
            const stall = !isAs && f32[o + 6] > 0.5;
            c.fillStyle = emerg ? amber : stall ? red : isAs ? cyan : "#94a3b8";
            drawBox(vx - 7, vy - 5, 14, 10, 3); c.fill();
          }
        };
        drawRoad(0, half - 4, "LEGACY FIXED-CYCLE SIGNAL (QUEUE SPILL & STALLS)", red, false);
        drawRoad(half + 4, half - 4, "CAUSAL CONFLICT-ZONE SLOT RESERVATION (ZERO GRIDLOCK)", cyan, true);
      } else if (rMode === "oscillograph") {
        // 09: GridGuard 3-Phase Fault Oscillograph + 6 Substation Breakers
        const splitY = H * 0.58;
        c.fillStyle = cyan;
        c.fillText("LIVE 3-PHASE CURRENT OSCILLOGRAPH (Ia / Ib / Ic) & 6-LINE SUBSTATION BREAKERS", 16, 22);
        const colors = [cyan, amber, purple];
        const midY = 34 + (splitY - 40) * 0.5;
        for (let ph = 0; ph < 3; ph += 1) {
          c.strokeStyle = colors[ph];
          c.lineWidth = 1.8;
          c.beginPath();
          for (let i = 0; i < 64; i += 1) {
            const px = 20 + (i / 63) * (W - 40);
            const py = midY - f32[labGOff + i * 3 + ph] * ((splitY - 60) * 0.17);
            if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
          }
          c.stroke();
        }
        // 6 Breaker status cards
        const bw = (W - 40) / 6;
        for (let i = 0; i < 6; i += 1) {
          const o = labGOff + 192 + i * 8;
          const x = 20 + i * bw;
          const faulted = f32[o] > 0.5;
          const legTrip = f32[o + 1] > 0.5;
          const asTrip = f32[o + 2] > 0.5;
          const falseTrip = f32[o + 6] > 0.5;
          c.fillStyle = faulted ? "rgba(245,158,11,0.18)" : falseTrip ? "rgba(239,68,68,0.16)" : "rgba(16,185,129,0.10)";
          c.strokeStyle = faulted ? amber : falseTrip ? red : green;
          c.fillRect(x + 4, splitY + 8, bw - 8, H - splitY - 22);
          c.strokeRect(x + 4, splitY + 8, bw - 8, H - splitY - 22);
          c.fillStyle = txtCol;
          c.fillText(`LINE ${i + 1}`, x + 12, splitY + 28);
          c.fillStyle = legTrip ? red : mutedCol;
          c.fillText(`LEG: ${falseTrip ? "FALSE TRIP" : legTrip ? "OPEN" : "CLOSED"}`, x + 12, splitY + 48);
          c.fillStyle = asTrip ? amber : green;
          c.fillText(`GRD: ${asTrip ? "ISOLATED" : "ONLINE"}`, x + 12, splitY + 68);
        }
      } else if (rMode === "prb_grid") {
        // 10: SliceCancel 12x8 Time-Frequency O-RAN PRB Waterfall
        const half = W * 0.5;
        const drawPrb = (ox, w, baseIdx, title, col) => {
          c.fillStyle = col;
          c.fillText(title, ox + 14, 22);
          const cw2 = (w - 32) / 12;
          const ch2 = (H - 54) / 8;
          for (let colI = 0; colI < 12; colI += 1) {
            for (let rowI = 0; rowI < 8; rowI += 1) {
              const v = Math.round(f32[labGOff + baseIdx + colI * 8 + rowI]);
              const x = ox + 16 + colI * cw2;
              const y = 34 + rowI * ch2;
              c.fillStyle = v === 3 ? red : v === 2 ? cyan : v === 1 ? "rgba(124,58,237,0.45)" : gridCol;
              c.fillRect(x + 1.5, y + 1.5, cw2 - 3, ch2 - 3);
            }
          }
        };
        drawPrb(0, half - 4, 0, "LEGACY SCHEDULER (RED = URLLC SLA COLLISION)", red);
        drawPrb(half + 4, half - 4, 96, "CAUSAL PREEMPTION (CYAN = ZERO-MISS URLLC)", cyan);
      } else if (rMode === "fec_queue") {
        // 11: CausalFabric 128:1 Switch Queue Oscillograph + 6-Slot Erasure Block
        const splitX = W * 0.56;
        c.fillStyle = cyan;
        c.fillText("128:1 INCAST SWITCH QUEUE (RED >1.8MB VS CYAN <22KB · 0 PFC)", 16, 22);
        c.fillStyle = green;
        c.fillText("0-RTT 4+2 ERASURE RECOVERY BLOCK", splitX + 14, 22);
        const gx = 54;
        const gy = 38;
        const gw = splitX - gx - 12;
        const gh = H - 56;
        c.fillStyle = isLight ? "rgba(15,23,42,0.03)" : "rgba(5,10,18,0.5)";
        c.fillRect(gx, gy, gw, gh);
        c.font = "500 9px 'JetBrains Mono', monospace";
        [{ v: 2000, lbl: "2.0MB" }, { v: 1000, lbl: "1.0MB" }, { v: 22, lbl: "22KB" }].forEach((tk) => {
          const ly = gy + gh - Math.min(1, tk.v / 2400) * (gh - 12) - 4;
          c.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.11)";
          c.beginPath(); c.moveTo(gx, ly); c.lineTo(gx + gw, ly); c.stroke();
          c.fillStyle = tk.v === 22 ? cyan : mutedCol;
          c.fillText(tk.lbl, 12, ly + 3);
        });
        c.strokeStyle = gridCol;
        c.strokeRect(gx, gy, gw, gh);
        c.strokeStyle = red;
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i < 64; i += 1) {
          const px = gx + (i / 63) * gw;
          const py = gy + gh - Math.min(1, f32[labGOff + i] / 2400) * (gh - 12);
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
        c.strokeStyle = cyan;
        c.lineWidth = 2.6;
        c.beginPath();
        for (let i = 0; i < 64; i += 1) {
          const px = gx + (i / 63) * gw;
          const py = gy + gh - Math.min(1, f32[labGOff + 64 + i] / 2400) * (gh - 12) - 4;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
        // Right: 6-slot erasure matrix
        const bx = splitX + 14;
        const bw = (W - bx - 18) / 2;
        const bh = (gh - 16) / 3;
        for (let s = 0; s < 6; s += 1) {
          const o = labGOff + 128 + s * 8;
          const isPar = f32[o + 1] > 0.5;
          const dropped = f32[o + 2] > 0.5;
          const rec = f32[o + 3] > 0.5;
          const x = bx + (s % 2) * bw;
          const y = gy + Math.floor(s / 2) * (bh + 8);
          c.fillStyle = rec ? "rgba(16,185,129,0.22)" : isPar ? "rgba(168,85,247,0.20)" : "rgba(0,229,255,0.12)";
          c.strokeStyle = rec ? green : isPar ? purple : cyan;
          c.fillRect(x + 4, y, bw - 8, bh);
          c.strokeRect(x + 4, y, bw - 8, bh);
          c.fillStyle = txtCol;
          c.fillText(isPar ? `PARITY P${s - 4}` : `DATA D${s}`, x + 12, y + 22);
          c.fillStyle = rec ? green : dropped ? red : mutedCol;
          c.fillText(rec ? "DROPPED → 0-RTT OK" : isPar ? "LINEAR PARITY" : "DIRECT P2P OK", x + 12, y + 42);
        }
      } else if (rMode === "agent_tree") {
        // 12: AgentGuard 7-Node Multi-Hop Delegation Tree + Equal-TS Critic Race Bars
        const splitX = W * 0.50;
        c.fillStyle = cyan;
        c.fillText("MULTI-HOP DELEGATION TREE (ATTENUATED CAPS + MAC)", 16, 22);
        c.fillStyle = amber;
        c.fillText("LIVE EQUAL-TS CRITIC VS TOOL RACE", splitX + 14, 22);
        const names = ["ROOT", "PLANNER", "CRITIC", "SQL", "WIRE", "SHELL", "AUDIT"];
        for (let i = 1; i < 7; i += 1) {
          const o = labGOff + i * 12;
          const p = Math.round(f32[o]);
          if (p >= 0 && p < 7) {
            const po = labGOff + p * 12;
            c.strokeStyle = gridCol;
            c.lineWidth = 1.6;
            c.beginPath();
            c.moveTo(16 + f32[po + 5] * (splitX - 32), 36 + f32[po + 6] * (H - 56));
            c.lineTo(16 + f32[o + 5] * (splitX - 32), 36 + f32[o + 6] * (H - 56));
            c.stroke();
          }
        }
        for (let i = 0; i < 7; i += 1) {
          const o = labGOff + i * 12;
          const nx = 16 + f32[o + 5] * (splitX - 32);
          const ny = 36 + f32[o + 6] * (H - 56);
          const st = Math.round(f32[o + 3]);
          const col = st === 2 ? amber : st === 3 ? red : i === 2 ? green : cyan;
          c.fillStyle = isLight ? "#ffffff" : "#0b1324";
          c.strokeStyle = col;
          c.lineWidth = f32[o + 7] > 0.2 ? 3 : 1.6;
          drawBox(nx - 34, ny - 14, 68, 28, 6); c.fill(); c.stroke();
          c.fillStyle = col;
          const nw = c.measureText(names[i]).width;
          c.fillText(names[i], nx - nw * 0.5, ny + 4);
        }
        // Right: Critic vs Tool race bars (clean label row ABOVE dual progress bars — zero text overlap!)
        const rx = splitX + 14;
        const rw = W - rx - 20;
        const rowStep = (H - 58) / 6;
        for (let i = 0; i < 6; i += 1) {
          const o = labGOff + 96 + i * 8;
          const y = 40 + i * rowStep;
          c.fillStyle = isLight ? "rgba(15,23,42,0.04)" : "rgba(15,23,42,0.55)";
          c.fillRect(rx, y, rw, rowStep - 8);
          c.strokeStyle = gridCol;
          c.strokeRect(rx, y, rw, rowStep - 8);
          if (f32[o + 7] > 0.5) {
            const inj = f32[o + 2] > 0.5 || f32[o + 6] > 0.5;
            const vetoed = f32[o + 4] > 0.5;
            const lbl = vetoed ? "VETOED PRE-COMMIT" : inj ? "RACING CRITIC..." : "AUTHORIZED";
            c.font = "600 9.5px 'JetBrains Mono', monospace";
            c.fillStyle = vetoed ? amber : inj ? red : green;
            c.fillText(`CALL #${i + 1} · ${lbl}`, rx + 8, y + 13);
            const barW = rw - 16;
            const barY = y + 19;
            c.fillStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.12)";
            c.fillRect(rx + 8, barY, barW, 6);
            c.fillRect(rx + 8, barY + 9, barW, 6);
            c.fillStyle = inj ? red : green;
            c.fillRect(rx + 8, barY, Math.min(barW, f32[o] * barW), 6);
            c.fillStyle = amber;
            c.fillRect(rx + 8, barY + 9, Math.min(barW, f32[o + 1] * barW), 6);
          } else {
            c.font = "500 9px 'JetBrains Mono', monospace";
            c.fillStyle = mutedCol;
            c.fillText(`SLOT #${i + 1} · IDLE`, rx + 8, y + 14);
          }
        }
      } else if (rMode === "kv_pipe") {
        // 13: TensorLink 16-Block Local-Memory Tile Map + Split Wire Pipe
        const splitX = W * 0.44;
        c.fillStyle = cyan;
        c.fillText("16-BLOCK DIRECT ACCELERATOR TILE MAP", 16, 22);
        c.fillStyle = purple;
        c.fillText("SPLIT WIRE PIPE: BASE64-JSON VS 40B PASS-BY-REF", splitX + 14, 22);
        const tw = (splitX - 36) / 4;
        const th = (H - 64) / 4;
        for (let i = 0; i < 16; i += 1) {
          const o = labGOff + i * 8;
          const x = 16 + (i % 4) * tw;
          const y = 38 + Math.floor(i / 4) * th;
          const alloc = f32[o] > 0.5;
          const flash = f32[o + 6] > 0.2;
          c.fillStyle = flash ? "rgba(16,185,129,0.35)" : alloc ? "rgba(0,229,255,0.16)" : gridCol;
          c.strokeStyle = flash ? green : alloc ? cyan : gridCol;
          c.fillRect(x + 3, y + 3, tw - 6, th - 6);
          c.strokeRect(x + 3, y + 3, tw - 6, th - 6);
          c.fillStyle = txtCol;
          c.fillText(`T${i}`, x + 8, y + 20);
          if (alloc) {
            c.fillStyle = green;
            c.fillText(`${Math.round(f32[o + 2])}KB`, x + 8, y + 38);
          }
        }
        // Right: split pipes (clean non-overlapping packet lanes!)
        const px = splitX + 14;
        const pw = W - px - 18;
        c.fillStyle = "rgba(239,68,68,0.12)";
        c.fillRect(px, 48, pw, 108);
        c.strokeStyle = "rgba(239,68,68,0.38)";
        c.strokeRect(px, 48, pw, 108);
        c.fillStyle = red;
        c.fillText("LEGACY HTTP BASE64+JSON: 349,642 B (~240 SEGMENTS)", px + 10, 68);

        c.fillStyle = "rgba(0,229,255,0.10)";
        c.fillRect(px, 184, pw, 108);
        c.strokeStyle = "rgba(0,229,255,0.38)";
        c.strokeRect(px, 184, pw, 108);
        c.fillStyle = cyan;
        c.fillText("PASS-BY-REF DESCRIPTOR: 248 B (1,410× LESS WIRE)", px + 10, 204);

        c.font = "600 9px 'JetBrains Mono', monospace";
        for (let i = 0; i < 10; i += 1) {
          const o = labGOff + 128 + i * 8;
          if (f32[o + 7] < 0.5) continue;
          const lane = i % 3;
          const p0 = Math.max(0, Math.min(1, f32[o]));
          const p1 = Math.max(0, Math.min(1, f32[o + 1]));
          const lx = px + 10 + p0 * (pw - 86);
          const ly = 80 + lane * 24;
          const ax = px + 10 + p1 * (pw - 52);
          const ay = 216 + lane * 24;
          // Staggered 3-lane red legacy JSON blocks (zero text smearing!)
          c.fillStyle = red;
          drawBox(lx, ly, 68, 18, 3); c.fill();
          c.fillStyle = "#040811";
          c.fillText("349 KB", lx + 15, ly + 12);
          // Crisp tiny green pass-by-ref claim tickets
          c.fillStyle = green;
          drawBox(ax, ay, 34, 16, 3); c.fill();
          c.fillStyle = "#040811";
          c.fillText("40B", ax + 7, ay + 11);
        }
      } else if (rMode === "pqc_ladder") {
        // 14: QuantumWire Single-MTU Handshake Ladder + 8-Peer BFT Quorum Ring
        const splitX = W * 0.54;
        c.fillStyle = cyan;
        c.fillText("1-RTT SINGLE-MTU (1,192 B) VS MULTI-MTU FRAGMENTED", 16, 22);
        c.fillStyle = green;
        c.fillText("8-PEER QUORUM & KEY-EPOCH RING", splitX + 14, 22);
        const lx = 24;
        const lw = splitX - 40;
        c.strokeStyle = red;
        c.strokeRect(lx, 42, lw, 118);
        c.fillStyle = red;
        c.fillText("LEGACY MULTI-MTU HANDSHAKE (2–3 RTT · FRAGMENTS)", lx + 8, 60);
        c.strokeStyle = cyan;
        c.strokeRect(lx, 182, lw, 118);
        c.fillStyle = cyan;
        c.fillText("SINGLE-MTU 1-RTT HANDSHAKE (954 µs · 0 FRAGS)", lx + 8, 200);
        for (let i = 0; i < 16; i += 1) {
          const o = labGOff + i * 8;
          if (f32[o + 7] < 0.5) continue;
          const isQw = f32[o + 2] > 0.5;
          const fx = lx + 10 + f32[o] * (lw - 64);
          const fy = isQw ? 228 + (i % 3) * 20 : 84 + (i % 3) * 22;
          c.fillStyle = isQw ? (f32[o + 3] > 2.5 ? amber : green) : red;
          c.fillRect(fx, fy, isQw ? 44 : 62, 14);
        }
        // Right: 8-peer circular quorum ring
        const cx = splitX + (W - splitX) * 0.5;
        const cy = H * 0.54;
        const rad = Math.min((W - splitX) * 0.34, H * 0.32);
        c.strokeStyle = gridCol;
        c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 8; i += 1) {
          const o = labGOff + 128 + i * 8;
          const ang = f32[o];
          const quar = f32[o + 1] > 0.5;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          c.fillStyle = quar ? red : green;
          c.beginPath(); c.arc(px, py, 12, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#040811";
          c.fillText(quar ? "Q" : `E${Math.round(f32[o + 3])}`, px - 7, py + 3);
        }
      }

      // Update 4 bespoke live KPI tiles
      labKpiEls.forEach(({ kp, valEl, subEl }) => {
        const asV = f32[labMOff + kp.as_idx];
        const legV = f32[labMOff + kp.leg_idx];
        const d = kp.dec || 0;
        const fmt = (v) => (d === 0 ? Math.round(v).toLocaleString("en-US") : v.toFixed(d));
        valEl.textContent = `${kp.prefix || ""}${fmt(asV)}${kp.suffix || ""}`;
        const legSuf = kp.leg_suffix !== undefined ? kp.leg_suffix : (kp.suffix || "");
        subEl.textContent = `${kp.label} (Legacy: ${kp.prefix || ""}${fmt(legV)}${legSuf})`;
      });
    };

    // Watermarked NDA Executive Summary Export (.md) & Print/PDF
    const exportBtn = document.getElementById("exportBriefBtn");
    if (exportBtn) {
      exportBtn.onclick = () => {
        const f32 = new Float32Array(mem.buffer);
        const curTier = sil && sil.tt_tiers ? sil.tt_tiers[szTierIdx] : {};
        const curInc = sil && sil.incumbents ? sil.incumbents[szIncIdx] : {};
        const lines = [
          `# alphasort Confidential NDA Briefing — ${briefing.name} (${briefing.sector})`,
          "",
          `> **WATERMARK:** ${meta.watermark || meta.nda_id}`,
          `> **NDA ID:** ${meta.nda_id} | **Licensee:** ${meta.licensee} | **Expires:** ${meta.expires_at}`,
          `> **Generated:** ${new Date().toISOString()}`,
          "",
          "## 1. Executive Summary",
          briefing.tagline || "",
          "",
          "## 2. Site-Sizing, 3-Year TCO & ASHRAE Thermal Snapshot (Rust WASM 2-Node ODE)",
          `- **Target Tier:** ${curTier.name || "Target"} (${szSites} sites, PUE ${szPue.toFixed(2)}, Ambient ${szAmb}°C, $${szKwh.toFixed(2)}/kWh)`,
          `- **Incumbent Baseline:** ${curInc.name || "Incumbent"}`,
          `- **3-Year All-In TCO:** $${Math.round(f32[szMetricOff + 14]).toLocaleString("en-US")} vs. $${Math.round(f32[szMetricOff + 15]).toLocaleString("en-US")} (${f32[szMetricOff + 16].toFixed(2)}x, Payback ${f32[szMetricOff + 17].toFixed(1)} mo)`,
          `- **Facility Power Reduction:** ${f32[szMetricOff + 8].toFixed(1)}% (${f32[szMetricOff + 9].toFixed(2)} MWh/yr, ${f32[szMetricOff + 12].toFixed(2)} tCO2e/yr, ${f32[szMetricOff + 11].toFixed(2)} cooling tons)`,
          `- **Transient Peak Junction Temp:** ${f32[szMetricOff + 18].toFixed(1)}°C / ${f32[szMetricOff + 20].toFixed(0)}°C (+${f32[szMetricOff + 21].toFixed(1)}°C headroom)`,
          "",
          "## 3. Verified Benchmarks",
          ...(briefing.benchmarks || []).map((b) => `- **${b.label}:** ${b.value} (${b.detail}) [${b.provenance}]`),
          "",
          "## 4. Comparison Tiers",
          ...(briefing.power_comparisons || []).map((c) => `- **${c.tier}** vs. ${c.incumbent}: ${c.tt_w}W vs. ${c.inc_w}W (${c.reduction_pct}%) — ${c.mc_ci}`),
          ""
        ];
        const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `alphasort-${briefing.slug}-${meta.nda_id}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
    }

    const printBtn = document.getElementById("printBriefBtn");
    if (printBtn) {
      printBtn.onclick = () => window.print();
    }

    const hubBtn = document.getElementById("portfolioHubBtn");
    if (hubBtn) {
      hubBtn.hidden = !(Array.isArray(meta.scopes) && meta.scopes.includes("portfolio"));
    }

    const updateDomTelemetry = (f32) => {
      const legDef = Math.round(f32[tOff + 2]);
      const asDef = Math.round(f32[tOff + 3]);
      const legLat = f32[tOff + 4];
      const asLat = f32[tOff + 5];
      const legSync = f32[tOff + 6];
      const asSync = f32[tOff + 7];
      const legW = f32[tOff + 8];
      const asW = f32[tOff + 9];
      const legBtu = f32[tOff + 10];
      const asBtu = f32[tOff + 11];
      const legC = f32[tOff + 12];
      const asC = f32[tOff + 13];
      const legTp = f32[tOff + 14];
      const asTp = f32[tOff + 15];
      const held = Math.round(f32[tOff + 16]);
      const resolved = Math.round(f32[tOff + 17]);
      const alertCode = Math.round(f32[tOff + 23]);

      const setTxt = (id, v) => {
        const node = document.getElementById(id);
        if (node) node.textContent = v;
      };

      const fmtLat = (us) => (us >= 1000 ? `${(us / 1000).toFixed(2)} ms` : `${us.toFixed(1)} µs`);
      const pwrCut = legW > 1 ? Math.round((1 - asW / legW) * 100) : 0;
      const syncCut = Math.round(legSync - asSync);

      setTxt("telDefAs", String(asDef));
      setTxt("telDefLeg", `Legacy: ${legDef}`);
      setTxt("telDefSub", `${resolved} causal vetoes safely resolved (${held} held in guard)`);

      setTxt("telLatAs", fmtLat(asLat));
      setTxt("telLatLeg", `Legacy: ${fmtLat(legLat)}`);
      setTxt("telLatSub", "Deterministic event-driven coordination envelope");

      setTxt("telPwrAs", `${Math.round(asW)} W`);
      setTxt("telPwrLeg", `Legacy: ${Math.round(legW)} W`);
      setTxt("telPwrSub", `-${pwrCut}% cut · ${Math.round(asBtu).toLocaleString("en-US")} vs ${Math.round(legBtu).toLocaleString("en-US")} BTU/hr`);

      setTxt("telTempAs", `${asC.toFixed(1)} °C`);
      setTxt("telTempLeg", `Legacy: ${legC.toFixed(1)} °C`);
      setTxt("telTempSub", "Calibrated first-law facility thermal envelope");

      setTxt("telSyncAs", `${asSync.toFixed(1)}%`);
      setTxt("telSyncLeg", `Legacy: ${legSync.toFixed(0)}%`);
      setTxt("telSyncSub", `-${syncCut}% fewer synchronization messages (event-driven)`);

      const unit = sim.throughput_unit || "";
      setTxt("telTpAs", `${asTp.toFixed(1)}${unit ? ` ${unit}` : ""}`);
      setTxt("telTpLeg", `Legacy: ${legTp.toFixed(1)}${unit ? ` ${unit}` : ""}`);
      setTxt("telTpSub", `Shared event stream: ${Math.round(f32[tOff + 1])} total waves`);

      if (alertBar && alertText) {
        if (alertCode > 0 && sim.alerts && sim.alerts[String(alertCode)]) {
          alertText.textContent = sim.alerts[String(alertCode)];
          alertBar.classList.add("is-alert");
        } else {
          alertText.textContent = `Running live Rust WebAssembly simulation (${briefing.name}) — use Inject Event buttons or sliders to stress-test causal ordering.`;
          alertBar.classList.remove("is-alert");
        }
      }
    };

    const drawPane = (f32, paneId, rx, ry, rw, rh, isLight) => {
      const padX = 24;
      const padTop = 44;
      const padBot = 26;
      const gx = rx + padX;
      const gy = ry + padTop;
      const gw = Math.max(80, rw - padX * 2);
      const gh = Math.max(80, rh - padTop - padBot);

      const mapX = (nx) => gx + nx * gw;
      const mapY = (ny) => gy + ny * gh;

      // Pane background & border
      ctx.save();
      ctx.fillStyle = isLight
        ? (paneId === 1 ? "rgba(255, 255, 255, 0.92)" : "rgba(248, 250, 252, 0.9)")
        : (paneId === 1 ? "rgba(8, 15, 28, 0.92)" : "rgba(14, 12, 20, 0.88)");
      ctx.fillRect(rx, ry, rw, rh);

      // Subtle schematic grid
      ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.045)" : "rgba(148, 163, 184, 0.05)";
      ctx.lineWidth = 1;
      for (let x = rx + 28; x < rx + rw; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x, ry + rh);
        ctx.stroke();
      }
      for (let y = ry + 28; y < ry + rh; y += 36) {
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx + rw, y);
        ctx.stroke();
      }

      // Pane header badge
      const title = paneId === 1 ? sim.alphasort_label : sim.legacy_label;
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = paneId === 1
        ? (isLight ? "#0284c7" : "#00e5ff")
        : (isLight ? "#dc2626" : "#f87171");
      ctx.fillText(paneId === 1 ? "● ALPHASORT DETERMINISTIC" : "▲ LEGACY INCUMBENT", rx + 14, ry + 20);
      ctx.font = "400 10.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = isLight ? "#475569" : "#94a3b8";
      const maxTitleW = rw - 28;
      let clipped = title;
      while (clipped.length > 12 && ctx.measureText(clipped).width > maxTitleW) {
        clipped = `${clipped.slice(0, -4)}...`;
      }
      ctx.fillText(clipped, rx + 14, ry + 35);

      // 1. Edges
      const eCount = wasm.edges_len();
      for (let i = 0; i < eCount; i += 1) {
        const o = eOff + i * 7;
        if (Math.round(f32[o]) !== paneId) continue;
        const x1 = mapX(f32[o + 1]);
        const y1 = mapY(f32[o + 2]);
        const x2 = mapX(f32[o + 3]);
        const y2 = mapY(f32[o + 4]);
        const kind = Math.round(f32[o + 5]);
        const inten = f32[o + 6];

        ctx.save();
        if (kind === 1) {
          ctx.strokeStyle = isLight
            ? `rgba(2, 132, 199, ${(0.28 + inten * 0.4).toFixed(2)})`
            : `rgba(0, 229, 255, ${(0.26 + inten * 0.42).toFixed(2)})`;
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 1.6;
        } else if (kind === 2) {
          ctx.strokeStyle = isLight ? "rgba(217, 119, 6, 0.35)" : "rgba(251, 146, 60, 0.32)";
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.2;
        } else if (kind === 3) {
          ctx.strokeStyle = isLight ? "rgba(5, 150, 105, 0.45)" : "rgba(52, 211, 153, 0.42)";
          ctx.lineWidth = 1.5;
        } else {
          ctx.strokeStyle = isLight ? "rgba(71, 85, 105, 0.32)" : "rgba(148, 163, 184, 0.28)";
          ctx.lineWidth = 1.4;
        }
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Shockwaves
      const wCount = wasm.waves_len();
      for (let i = 0; i < wCount; i += 1) {
        const o = wOff + i * 6;
        if (Math.round(f32[o]) !== paneId) continue;
        const wx = mapX(f32[o + 1]);
        const wy = mapY(f32[o + 2]);
        const wr = f32[o + 3] * Math.min(gw, gh);
        const alpha = f32[o + 4];
        const kind = Math.round(f32[o + 5]);
        const rgb = kind === 1 ? "248, 113, 113" : kind === 2 ? "52, 211, 153" : kind === 3 ? "129, 140, 248" : "0, 229, 255";
        ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.65).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wx, wy, Math.max(4, wr), 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Racing Packets
      const pCount = wasm.packets_len();
      for (let i = 0; i < pCount; i += 1) {
        const o = pOff + i * 8;
        if (Math.round(f32[o]) !== paneId) continue;
        const x1 = mapX(f32[o + 1]);
        const y1 = mapY(f32[o + 2]);
        const x2 = mapX(f32[o + 3]);
        const y2 = mapY(f32[o + 4]);
        const t = f32[o + 5];
        const kind = Math.round(f32[o + 6]);
        const size = f32[o + 7];

        const tail = Math.max(0, t - 0.16);
        const tx = x1 + (x2 - x1) * tail;
        const ty = y1 + (y2 - y1) * tail;
        const hx = x1 + (x2 - x1) * t;
        const hy = y1 + (y2 - y1) * t;

        let color = isLight ? "#0f172a" : "#e2e8f0";
        if (kind === 1) color = isLight ? "#0284c7" : "#00e5ff";
        else if (kind === 2) color = "#f59e0b";
        else if (kind === 3) color = "#ef4444";
        else if (kind === 4) color = isLight ? "#059669" : "#34d399";
        else if (kind === 5) color = isLight ? "rgba(217, 119, 6, 0.55)" : "rgba(251, 146, 60, 0.55)";

        ctx.strokeStyle = color;
        ctx.lineWidth = 2.1 * size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(hx, hy, 2.7 * size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Nodes
      const nCount = wasm.nodes_len();
      const labels = sim.node_labels || [];
      const minDim = Math.min(gw, gh);
      for (let i = 0; i < nCount; i += 1) {
        const o = nOff + i * 10;
        if (Math.round(f32[o]) !== paneId) continue;
        const nx = mapX(f32[o + 1]);
        const ny = mapY(f32[o + 2]);
        const rad = Math.max(12, Math.min(24, f32[o + 3] * minDim * 0.85));
        const kind = Math.round(f32[o + 4]);
        const state = Math.round(f32[o + 5]);
        const load = f32[o + 6];
        const pulse = f32[o + 7];
        const labelIdx = Math.round(f32[o + 8]);

        let stroke = isLight ? "#475569" : "#64748b";
        let fill = isLight ? "#ffffff" : "#0f172a";
        if (state === 3) {
          stroke = "#ef4444";
          fill = isLight ? "#fee2e2" : "rgba(127, 29, 29, 0.78)";
        } else if (state === 4) {
          stroke = isLight ? "#059669" : "#34d399";
          fill = isLight ? "#d1fae5" : "rgba(6, 78, 59, 0.72)";
        } else if (state === 2) {
          stroke = isLight ? "#4f46e5" : "#818cf8";
          fill = isLight ? "#e0e7ff" : "rgba(49, 46, 129, 0.72)";
        } else if (kind === 2) {
          stroke = isLight ? "#0284c7" : "#00e5ff";
          fill = isLight ? "#e0f2fe" : "rgba(8, 47, 73, 0.82)";
        } else if (kind === 4) {
          stroke = isLight ? "#059669" : "#34d399";
        } else if (state === 1) {
          stroke = isLight ? "#0369a1" : "#38bdf8";
        }

        // Outer pulse halo
        if (pulse > 0.08) {
          ctx.fillStyle = state === 3
            ? `rgba(239, 68, 68, ${(pulse * 0.25).toFixed(3)})`
            : `rgba(0, 229, 255, ${(pulse * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(nx, ny, rad + 6 + pulse * 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Node shape by archetype
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = kind === 2 ? 2.4 : 1.7;
        ctx.beginPath();
        if (kind === 2) {
          // Diamond causal guard
          ctx.moveTo(nx, ny - rad * 1.15);
          ctx.lineTo(nx + rad * 1.15, ny);
          ctx.lineTo(nx, ny + rad * 1.15);
          ctx.lineTo(nx - rad * 1.15, ny);
          ctx.closePath();
        } else if (kind === 4) {
          // Rounded square safety interlock
          const s = rad * 0.95;
          ctx.rect(nx - s, ny - s, s * 2, s * 2);
        } else {
          ctx.arc(nx, ny, rad, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();

        // Thermal / utilization load arc on compute cores
        if (kind === 1 || kind === 2) {
          ctx.strokeStyle = load > 0.75 ? "#f97316" : (isLight ? "#0284c7" : "#00e5ff");
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(nx, ny, rad + 3.5, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, load));
          ctx.stroke();
        }

        // Node label
        const lbl = labels[labelIdx] || `N${i}`;
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = isLight ? "#0f172a" : "#e2e8f0";
        ctx.fillText(lbl, nx, ny + rad + 14);
        ctx.textAlign = "left";
      }

      ctx.restore();
    };

    const drawSparklineBar = (f32, x, y, w, h, isLight) => {
      ctx.save();
      ctx.fillStyle = isLight ? "rgba(241, 245, 249, 0.94)" : "rgba(5, 9, 18, 0.92)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.1)" : "rgba(148, 163, 184, 0.14)";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();

      const drawSeries = (sx, sw, seriesLegIdx, seriesAsIdx, label) => {
        let maxV = 10;
        for (let i = 0; i < hLen; i += 1) {
          const v0 = f32[hOff + i * 4 + seriesLegIdx];
          const v1 = f32[hOff + i * 4 + seriesAsIdx];
          if (v0 > maxV) maxV = v0;
          if (v1 > maxV) maxV = v1;
        }
        maxV *= 1.15;

        ctx.font = "500 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = isLight ? "#475569" : "#94a3b8";
        ctx.fillText(label, sx, y + 14);

        const py = y + 20;
        const ph = h - 26;
        const plotLine = (sIdx, color) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let i = 0; i < hLen; i += 1) {
            const v = f32[hOff + i * 4 + sIdx];
            const px = sx + (i / (hLen - 1)) * sw;
            const ny = py + ph - (v / maxV) * ph;
            if (i === 0) ctx.moveTo(px, ny);
            else ctx.lineTo(px, ny);
          }
          ctx.stroke();
        };
        plotLine(seriesLegIdx, isLight ? "#dc2626" : "#f87171");
        plotLine(seriesAsIdx, isLight ? "#0284c7" : "#00e5ff");
      };

      const half = Math.floor((w - 48) / 2);
      drawSeries(x + 14, half, 0, 1, "LIVE FACILITY POWER (W) · RED=LEGACY · CYAN=ALPHASORT");
      drawSeries(x + 30 + half, half, 2, 3, "LIVE DECISION LATENCY (µs) · RED=LEGACY · CYAN=ALPHASORT");
      ctx.restore();
    };

    const paintAll = () => {
      const f32 = new Float32Array(mem.buffer);
      const isLight = prefs.theme === "light";
      ctx.clearRect(0, 0, cw, ch);

      const sparkH = 62;
      const stageH = ch - sparkH;
      const stacked = cw < 720 && viewMode === "split";

      if (viewMode === "split") {
        if (stacked) {
          const halfH = Math.floor(stageH / 2);
          drawPane(f32, 0, 0, 0, cw, halfH, isLight);
          drawPane(f32, 1, 0, halfH, cw, stageH - halfH, isLight);
          ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.16)" : "rgba(148, 163, 184, 0.2)";
          ctx.beginPath();
          ctx.moveTo(0, halfH);
          ctx.lineTo(cw, halfH);
          ctx.stroke();
        } else {
          const halfW = Math.floor(cw / 2);
          drawPane(f32, 0, 0, 0, halfW, stageH, isLight);
          drawPane(f32, 1, halfW, 0, cw - halfW, stageH, isLight);
          ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.16)" : "rgba(148, 163, 184, 0.2)";
          ctx.beginPath();
          ctx.moveTo(halfW, 0);
          ctx.lineTo(halfW, stageH);
          ctx.stroke();
        }
      } else if (viewMode === "alphasort") {
        drawPane(f32, 1, 0, 0, cw, stageH, isLight);
      } else {
        drawPane(f32, 0, 0, 0, cw, stageH, isLight);
      }

      drawSparklineBar(f32, 0, stageH, cw, sparkH, isLight);

      // Subtle forensic NDA watermark overlay
      if (meta && meta.watermark) {
        ctx.save();
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.24)" : "rgba(148, 163, 184, 0.24)";
        ctx.textAlign = "right";
        ctx.fillText(meta.watermark, cw - 12, stageH - 8);
        ctx.restore();
      }

      updateDomTelemetry(f32);
      paintBespokeLab(f32, isLight);
      paintSilicon(f32, isLight);
      paintThroughput(f32, isLight);
    };

    repaintSimOnce = () => {
      paintAll();
      if (hasSzWasm) paintSizing();
    };

    // Single unified resize handler cleaned up automatically in stopSimulation()
    activeResizeHandler = () => {
      fitCanvas();
      if (hasLabWasm) fitLabCanvas();
      if (hasSilWasm) fitSilCanvas();
      if (hasTpWasm) fitTpCanvas();
      if (hasSzWasm) fitSzCanvas();
      if (repaintSimOnce) repaintSimOnce();
    };
    window.addEventListener("resize", activeResizeHandler, { passive: true });

    let lastTs = performance.now();
    const tick = (ts) => {
      if (!activeWasm) return;
      const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
      lastTs = ts;
      if (!simPaused && !document.hidden) {
        activeWasm.step(dt);
      }
      paintAll();
      simRafId = window.requestAnimationFrame(tick);
    };

    // Prime initial frames so telemetry & sparkline populate immediately
    for (let k = 0; k < 20; k += 1) {
      wasm.step(0.025);
    }
    syncSlidersFromWasm();
    paintAll();
    simRafId = window.requestAnimationFrame(tick);
  };

  /* 7. Unlock Orchestration */
  const attemptUnlock = async (rawToken, isAuto) => {
    if (!vault || !slug) return;
    if (unlockBtn) unlockBtn.disabled = true;
    try {
      const result = await vault.unlockVertical({
        token: rawToken,
        slug,
        basePath: "../../",
        authEndpoint: cfg.ndaAuthEndpoint || "",
        onProgress: (msg) => setGateStatus(msg, false)
      });

      if (gateSection) gateSection.hidden = true;
      if (workbench) workbench.hidden = false;
      if (statusPill) {
        statusPill.textContent = `NDA Verified · ${result.meta.nda_id}`;
        statusPill.className = "v-pill v-pill-unlocked";
      }
      setGateStatus("", false);
      renderBriefingTabs(result.briefing);
      mountSimulator(result.wasm, result.briefing, result.meta);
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
        setGateStatus("Enter your NDA-authorized access token to decrypt this vertical briefing.", true);
        return;
      }
      attemptUnlock(val, false);
    });
  }

  // Auto-unlock via scrubbed URL fragment (#token=...) or active sessionStorage token
  if (vault) {
    const fragToken = vault.extractUrlFragmentToken();
    const sessToken = fragToken || vault.loadSessionToken();
    if (sessToken) {
      if (tokenInput) tokenInput.value = sessToken;
      attemptUnlock(sessToken, !fragToken);
    }
  }
})();
