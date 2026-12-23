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
    slicecancel: "10 · SliceCancel"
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
          const a = el("a", "v-switch-pill", `Open ${VERTICAL_NAMES[s] || s} →`);
          a.href = `../${s}/`;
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

  const stopSimulation = () => {
    if (simRafId) {
      window.cancelAnimationFrame(simRafId);
      simRafId = 0;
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
        tdCut.appendChild(el("span", "status-badge", `-${pc.reduction_pct}% (${Math.round(pc.heat_saved_btu_hr).toLocaleString("en-US")} BTU/hr)`));
        tr.appendChild(tdCut);
        tr.appendChild(el("td", "", `${pc.annual_mwh_saved} MWh · ${pc.annual_co2_saved_t} tCO2e`));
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
      switcherEl.appendChild(el("span", "v-switch-label", "Authorized Verticals:"));
      (meta.scopes || []).forEach((s) => {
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
    window.addEventListener("resize", () => {
      fitCanvas();
      if (repaintSimOnce) repaintSimOnce();
    }, { passive: true });

    const mem = wasm.memory;
    const nOff = wasm.nodes_ptr() >>> 2;
    const eOff = wasm.edges_ptr() >>> 2;
    const pOff = wasm.packets_ptr() >>> 2;
    const wOff = wasm.waves_ptr() >>> 2;
    const tOff = wasm.telemetry_ptr() >>> 2;
    const hOff = wasm.history_ptr() >>> 2;
    const hLen = wasm.history_len();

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
    };

    repaintSimOnce = paintAll;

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
