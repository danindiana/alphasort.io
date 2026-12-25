(() => {
  "use strict";

  const canvas = document.getElementById("sandboxCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const wBtns = Array.from(document.querySelectorAll("[data-sb-workload]"));
  const injectBtn = document.getElementById("sbInjectBtn");
  const pauseBtn = document.getElementById("sbPauseBtn");
  const resetBtn = document.getElementById("sbResetBtn");
  const skewSlider = document.getElementById("sbSkewSlider");
  const skewVal = document.getElementById("sbSkewVal");
  const sparseSlider = document.getElementById("sbSparseSlider");
  const sparseVal = document.getElementById("sbSparseVal");

  const kpiBound = document.getElementById("sbKpiBound");
  const kpiAsync = document.getElementById("sbKpiAsync");
  const kpiSaves = document.getElementById("sbKpiSaves");
  const kpiDuty = document.getElementById("sbKpiDuty");
  const captionEl = document.getElementById("sbCaption");

  const WORKLOAD_META = [
    {
      name: "Order / Cancel Skew",
      top: "Arrival-Order Async Queue (Delayed Cancel Loses Race)",
      bot: "Bounded-Window Coordination (Cancel Preempts Fill Pre-Commit)",
      cap: "Synthetic workload 01: Simulates skewed cancel vs. fill arrivals. Unordered queues commit stale fills; bounded horizon holds conflicts for pre-commit resolution."
    },
    {
      name: "Safety-Veto Preemption",
      top: "Unordered Tool Dispatch (Action Commits Before Critic)",
      bot: "Bounded-Window Coordination (Parallel Safety Veto Wins Tie)",
      cap: "Synthetic workload 02: Simulates a parallel safety critic racing a high-consequence action. Bounded coordination guarantees veto precedence before execution."
    },
    {
      name: "Sparse Duty-Cycle",
      top: "Continuous Polling Loop (100% Active Cycles on Idle Stream)",
      bot: "Event-Driven Activation (Fires Strictly on State Transitions)",
      cap: "Synthetic workload 03: Simulates sparse real-world telemetry. Continuous polling burns fixed compute cycles while event-driven dispatch scales down with sparsity."
    }
  ];

  const prefersReduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let wasm = null;
  let paused = prefersReduced;
  let visible = true;
  let workload = 0;
  let rafId = 0;
  let lastTs = performance.now();
  let width = 800;
  let height = 310;

  const drawBox = (x, y, w, h, r) => {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(320, Math.round(rect.width || 800));
    height = Math.max(240, Math.round(rect.height || 310));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const render = () => {
    if (!wasm) return;
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const bg = isLight ? "#eef3fa" : "#050912";
    const laneBg = isLight ? "rgba(255,255,255,0.88)" : "rgba(12,18,31,0.88)";
    const border = isLight ? "rgba(15,23,42,0.14)" : "rgba(148,163,184,0.2)";
    const textMain = isLight ? "#0b1220" : "#f1f5f9";
    const textMuted = isLight ? "#475569" : "#94a3b8";
    const cyan = isLight ? "#0284c7" : "#00e5ff";
    const green = isLight ? "#059669" : "#34d399";
    const red = isLight ? "#dc2626" : "#f87171";
    const amber = isLight ? "#b45309" : "#fbbf24";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const pad = 16;
    const midY = Math.round(height * 0.5);
    const laneH = midY - pad * 1.35;
    const laneW = width - pad * 2;
    const gateX = Math.round(pad + laneW * 0.7);
    const meta = WORKLOAD_META[workload] || WORKLOAD_META[0];

    /* Top & Bottom Lane Panels */
    [
      { y: pad, title: meta.top, accent: red, gateLabel: "UNORDERED COMMIT" },
      { y: midY + pad * 0.35, title: meta.bot, accent: cyan, gateLabel: "BOUNDED HORIZON" }
    ].forEach((lane, idx) => {
      drawBox(pad, lane.y, laneW, laneH, 8);
      ctx.fillStyle = laneBg;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.stroke();

      /* Gate vertical line */
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = idx === 0 ? "rgba(248,113,113,0.45)" : "rgba(0,229,255,0.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gateX, lane.y + 24);
      ctx.lineTo(gateX, lane.y + laneH - 10);
      ctx.stroke();
      ctx.restore();

      if (idx === 1) {
        ctx.fillStyle = isLight ? "rgba(2,132,199,0.08)" : "rgba(0,229,255,0.08)";
        ctx.fillRect(gateX - 24, lane.y + 24, 24, laneH - 34);
      }

      ctx.fillStyle = lane.accent;
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText(lane.title, pad + 12, lane.y + 18);

      ctx.fillStyle = textMuted;
      ctx.font = "500 10px 'JetBrains Mono', monospace";
      ctx.fillText(lane.gateLabel, Math.min(gateX - 44, width - 130), lane.y + laneH - 8);
    });

    /* Read WASM output buffers */
    const f32 = new Float32Array(wasm.memory.buffer);
    const evOff = wasm.sb_events_ptr() >>> 2;
    const evCount = wasm.sb_events_len() / 6;
    const mOff = wasm.sb_metrics_ptr() >>> 2;

    for (let i = 0; i < evCount; i += 1) {
      const o = evOff + i * 6;
      if (f32[o + 5] < 0.5) continue;
      const ex = pad + f32[o] * laneW;
      const laneIdx = Math.round(f32[o + 2]);
      const kind = Math.round(f32[o + 3]);
      const state = Math.round(f32[o + 4]);

      const laneTop = laneIdx === 0 ? pad : midY + pad * 0.35;
      const relY = laneIdx === 0 ? (f32[o + 1] - 0.18) / 0.24 : (f32[o + 1] - 0.66) / 0.24;
      const clampedRel = Math.max(0.18, Math.min(0.84, relY));
      const ey = laneTop + 26 + clampedRel * (laneH - 42);

      let col = textMain;
      let rad = 4.5;
      if (state === 2) {
        col = red;
        rad = 6.5;
      } else if (state === 3) {
        col = green;
        rad = 6;
      } else if (kind === 2) {
        col = cyan;
        rad = 5;
      } else if (kind === 1) {
        col = amber;
        rad = 5.5;
      } else {
        col = laneIdx === 0 ? textMuted : cyan;
      }

      if (state === 2 || state === 3) {
        ctx.fillStyle = state === 2 ? "rgba(248,113,113,0.22)" : "rgba(52,211,153,0.24)";
        ctx.beginPath();
        ctx.arc(ex, ey, rad * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ex, ey, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    /* Sync live KPI tiles */
    const bRaces = Math.round(f32[mOff]);
    const aRaces = Math.round(f32[mOff + 1]);
    const saves = Math.round(f32[mOff + 2]);
    const duty = Math.round(f32[mOff + 3]);
    if (kpiBound) kpiBound.textContent = String(bRaces);
    if (kpiAsync) kpiAsync.textContent = String(aRaces);
    if (kpiSaves) kpiSaves.textContent = String(saves);
    if (kpiDuty) kpiDuty.textContent = `${duty}% vs 100%`;
  };

  const tick = (ts) => {
    const dt = Math.min(0.05, Math.max(0.008, (ts - lastTs) / 1000));
    lastTs = ts;
    if (wasm && !paused && visible && !document.hidden) {
      wasm.sb_step(dt);
      render();
    }
    if (!paused && visible && !document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const ensureLoop = () => {
    window.cancelAnimationFrame(rafId);
    if (!paused && visible && !document.hidden) {
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const syncSliders = () => {
    if (skewSlider && skewVal) {
      const s = Number(skewSlider.value) || 62;
      skewVal.textContent = `${s}%`;
      if (wasm) wasm.sb_set_param(0, s / 100);
    }
    if (sparseSlider && sparseVal) {
      const sp = Number(sparseSlider.value) || 78;
      sparseVal.textContent = `${sp}%`;
      if (wasm) wasm.sb_set_param(1, sp / 100);
    }
  };

  wBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      workload = Number(btn.getAttribute("data-sb-workload")) || 0;
      wBtns.forEach((o) => {
        const on = o === btn;
        o.classList.toggle("is-active", on);
        o.setAttribute("aria-pressed", String(on));
      });
      if (captionEl) captionEl.textContent = (WORKLOAD_META[workload] || WORKLOAD_META[0]).cap;
      if (wasm) {
        wasm.sb_set_workload(workload);
        syncSliders();
        wasm.sb_inject(1);
        for (let i = 0; i < 8; i += 1) wasm.sb_step(0.025);
        render();
      }
    });
  });

  if (injectBtn) {
    injectBtn.addEventListener("click", () => {
      if (!wasm) return;
      wasm.sb_inject(1);
      wasm.sb_step(0.02);
      render();
    });
  }

  if (pauseBtn) {
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(paused));
    pauseBtn.addEventListener("click", () => {
      paused = !paused;
      pauseBtn.textContent = paused ? "Resume" : "Pause";
      pauseBtn.setAttribute("aria-pressed", String(paused));
      ensureLoop();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (!wasm) return;
      wasm.sb_init((Date.now() ^ 0xA1502026) >>> 0);
      syncSliders();
      wasm.sb_inject(1);
      for (let i = 0; i < 8; i += 1) wasm.sb_step(0.025);
      render();
    });
  }

  [skewSlider, sparseSlider].forEach((sl) => {
    if (!sl) return;
    sl.addEventListener("input", () => {
      syncSliders();
      render();
    });
  });

  window.addEventListener("resize", () => {
    resize();
    render();
  }, { passive: true });

  document.addEventListener("visibilitychange", ensureLoop);

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) ensureLoop();
    }, { threshold: 0.05 });
    io.observe(canvas);
  }

  const loadSandboxWasm = async () => {
    if (typeof WebAssembly !== "object") return null;
    const url = "assets/wasm/sandbox.wasm?v=3.4.0";
    try {
      if (typeof WebAssembly.instantiateStreaming === "function") {
        try {
          const res = await WebAssembly.instantiateStreaming(fetch(url), {});
          return res.instance.exports;
        } catch (_streamErr) {
          /* fallback to arrayBuffer */
        }
      }
      const resp = await fetch(url);
      const buf = await resp.arrayBuffer();
      const res = await WebAssembly.instantiate(buf, {});
      return res.instance.exports;
    } catch (_err) {
      return null;
    }
  };

  loadSandboxWasm().then((exports) => {
    if (!exports || typeof exports.sb_init !== "function") return;
    wasm = exports;
    resize();
    wasm.sb_init(0xA1502026);
    syncSliders();
    wasm.sb_inject(1);
    for (let i = 0; i < 18; i += 1) wasm.sb_step(0.03);
    render();
    ensureLoop();
  });

  /* Upgraded Transparent Power & Thermal Scenario Calculator (Modeled Estimate · CLM-003) */
  const UI = window.ALPHASORT_UI;
  const CALC_PROFILES = {
    markets: { label: "Financial & Market Infrastructure", baseKwLo: 4.2, baseKwHi: 6.4, cutLo: 0.52, cutHi: 0.68 },
    security: { label: "Security, Transport & Agentic Governance", baseKwLo: 5.5, baseKwHi: 8.8, cutLo: 0.72, cutHi: 0.90 },
    compute: { label: "AI Fabrics & Sparse Compute", baseKwLo: 6.0, baseKwHi: 10.5, cutLo: 0.50, cutHi: 0.70 },
    physical: { label: "Energy, Telecom & Physical Autonomy", baseKwLo: 4.8, baseKwHi: 7.6, cutLo: 0.63, cutHi: 0.80 }
  };

  const estBtns = Array.from(document.querySelectorAll("[data-est-sites]"));
  const estFamBtns = Array.from(document.querySelectorAll("[data-est-family]"));
  const estSitesSlider = document.getElementById("estSitesSlider");
  const estSitesVal = document.getElementById("estSitesVal");
  const estPueSlider = document.getElementById("estPueSlider");
  const estPueVal = document.getElementById("estPueVal");
  const estRateSlider = document.getElementById("estRateSlider");
  const estRateVal = document.getElementById("estRateVal");
  const estMwh = document.getElementById("estMwh");
  const estCost = document.getElementById("estCost");
  const estBtu = document.getElementById("estBtu");
  const estCo2 = document.getElementById("estCo2");
  const estExportMd = document.getElementById("estExportMd");
  const estExportJson = document.getElementById("estExportJson");

  const calcState = { sites: 5, family: "security", pue: 1.35, rate: 0.14 };
  let lastScenario = null;

  if (estMwh && estBtu && estCo2) {
    const fmtK = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}M` : `${Math.round(n)}K`);
    const fmtUsd = (n) => (n >= 1000 ? `$${Math.round(n / 1000).toLocaleString("en-US")}K` : `$${Math.round(n)}`);

    const updateCalc = () => {
      const p = CALC_PROFILES[calcState.family] || CALC_PROFILES.security;
      const kwLo = calcState.sites * p.baseKwLo * p.cutLo * calcState.pue;
      const kwHi = calcState.sites * p.baseKwHi * p.cutHi * calcState.pue;
      const mwhLo = Math.round((kwLo * 8760) / 1000);
      const mwhHi = Math.round((kwHi * 8760) / 1000);
      const btuKLo = kwLo * 3.412;
      const btuKHi = kwHi * 3.412;
      const co2Lo = Math.round(mwhLo * 0.386);
      const co2Hi = Math.round(mwhHi * 0.386);
      const usdLo = Math.round(mwhLo * 1000 * calcState.rate);
      const usdHi = Math.round(mwhHi * 1000 * calcState.rate);

      estMwh.textContent = `${mwhLo.toLocaleString("en-US")}–${mwhHi.toLocaleString("en-US")} MWh/yr`;
      if (estCost) estCost.textContent = `${fmtUsd(usdLo)}–${fmtUsd(usdHi)}/yr`;
      estBtu.textContent = `${fmtK(btuKLo)}–${fmtK(btuKHi)} BTU/hr`;
      estCo2.textContent = `${co2Lo.toLocaleString("en-US")}–${co2Hi.toLocaleString("en-US")} tCO₂e/yr`;

      if (estSitesSlider) estSitesSlider.value = String(calcState.sites);
      if (estSitesVal) estSitesVal.textContent = `${calcState.sites} site${calcState.sites === 1 ? "" : "s"}`;
      if (estPueVal) estPueVal.textContent = calcState.pue.toFixed(2);
      if (estRateVal) estRateVal.textContent = `$${calcState.rate.toFixed(2)}/kWh`;

      estBtns.forEach((b) => {
        const on = Number(b.getAttribute("data-est-sites")) === calcState.sites;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      estFamBtns.forEach((b) => {
        const on = b.getAttribute("data-est-family") === calcState.family;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });

      lastScenario = {
        schema_version: 1,
        evidence_class: "MODELED_ESTIMATE",
        claim_ref: "CLM-003",
        inputs: {
          product_family: p.label,
          sites: calcState.sites,
          facility_pue: calcState.pue,
          electricity_usd_per_kwh: calcState.rate,
          hours_per_year: 8760,
          grid_carbon_factor_tco2e_per_mwh: 0.386
        },
        modeled_envelope: {
          electricity_saved_mwh_yr: [mwhLo, mwhHi],
          utility_savings_usd_yr: [usdLo, usdHi],
          thermal_load_relief_kbtu_hr: [Number(btuKLo.toFixed(1)), Number(btuKHi.toFixed(1))],
          carbon_offset_tco2e_yr: [co2Lo, co2Hi]
        },
        disclaimer: "Illustrative Modeled Estimate only (CLM-003). Actual savings depend on workload sparsity, incumbent rack baseline, and local tariff. Full empirical sizing is provided under mutual NDA."
      };
    };

    estBtns.forEach((b) => b.addEventListener("click", () => { calcState.sites = Number(b.getAttribute("data-est-sites")) || 5; updateCalc(); }));
    estFamBtns.forEach((b) => b.addEventListener("click", () => { calcState.family = b.getAttribute("data-est-family") || "security"; updateCalc(); }));
    if (estSitesSlider) estSitesSlider.addEventListener("input", () => { calcState.sites = Number(estSitesSlider.value) || 5; updateCalc(); });
    if (estPueSlider) estPueSlider.addEventListener("input", () => { calcState.pue = parseFloat(estPueSlider.value) || 1.35; updateCalc(); });
    if (estRateSlider) estRateSlider.addEventListener("input", () => { calcState.rate = parseFloat(estRateSlider.value) || 0.14; updateCalc(); });

    if (estExportJson && UI) {
      estExportJson.addEventListener("click", () => {
        if (!lastScenario) return;
        UI.downloadText("alphasort-power-scenario.json", JSON.stringify(lastScenario, null, 2), "application/json;charset=utf-8");
      });
    }
    if (estExportMd && UI) {
      estExportMd.addEventListener("click", () => {
        if (!lastScenario) return;
        const s = lastScenario;
        const md = [
          "# AlphaSort — Modeled Power & Thermal Scenario Summary",
          "",
          `- **Evidence Class:** \`${s.evidence_class}\` (Ref: \`${s.claim_ref}\`)`,
          `- **Product Family:** ${s.inputs.product_family}`,
          `- **Deployment Scale:** ${s.inputs.sites} site(s)`,
          `- **Facility PUE:** ${s.inputs.facility_pue.toFixed(2)}`,
          `- **Electricity Tariff:** $${s.inputs.electricity_usd_per_kwh.toFixed(2)}/kWh`,
          "",
          "## Modeled Annual Envelope",
          `- **Electricity Cut:** ${s.modeled_envelope.electricity_saved_mwh_yr[0].toLocaleString("en-US")}–${s.modeled_envelope.electricity_saved_mwh_yr[1].toLocaleString("en-US")} MWh/yr`,
          `- **Utility Cost Relief:** $${s.modeled_envelope.utility_savings_usd_yr[0].toLocaleString("en-US")}–$${s.modeled_envelope.utility_savings_usd_yr[1].toLocaleString("en-US")}/yr`,
          `- **Thermal Relief:** ${s.modeled_envelope.thermal_load_relief_kbtu_hr[0]}K–${s.modeled_envelope.thermal_load_relief_kbtu_hr[1]}K BTU/hr`,
          `- **Carbon Offset (0.386 tCO2e/MWh):** ${s.modeled_envelope.carbon_offset_tco2e_yr[0].toLocaleString("en-US")}–${s.modeled_envelope.carbon_offset_tco2e_yr[1].toLocaleString("en-US")} tCO2e/yr`,
          "",
          `> ${s.disclaimer}`
        ].join("\n");
        UI.downloadText("alphasort-power-scenario.md", md, "text/markdown;charset=utf-8");
      });
    }
    updateCalc();
  }
})();
