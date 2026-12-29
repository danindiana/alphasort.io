/* alphasort — NDA-Authorized Vertical Product Stack & Throughput Configurator
 * Strict CSP compatible (zero inline styles, zero third-party URLs), Dark & Light aware.
 * Decrypts the vertical's ASV1 AES-256-GCM vault in memory via window.ALPHASORT_VAULT
 * and renders all 11 hardware tiers, end-user throughput scaling, and pilot/SW licensing.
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

  const STORAGE_KEY = "alphasort_field_prefs_v1";
  const rootEl = document.documentElement;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const themeToggleBtn = document.getElementById("themeToggleBtn");

  let prefs = { theme: "dark" };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
  } catch (_err) {
    /* ignore */
  }

  let repaintChart = null;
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
    if (repaintChart) repaintChart();
  };

  applyTheme(prefs.theme);
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      applyTheme(prefs.theme === "light" ? "dark" : "light");
    });
  }

  window.addEventListener("alphasort:scheme-changed", (ev) => {
    const mode = ev && ev.detail && ev.detail.mode === "light" ? "light" : "dark";
    prefs.theme = mode;
    if (repaintChart) repaintChart();
  });

  const menuBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
  }

  /* Lightweight ambient WASM background (reuses public field.wasm) */
  const bgCanvas = document.getElementById("bgCanvas");
  const prefersReduced = Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  if (bgCanvas && typeof WebAssembly === "object" && !prefersReduced) {
    const bgCtx = bgCanvas.getContext("2d", { alpha: true });
    if (bgCtx) {
      fetch("../../../assets/wasm/field.wasm?v=2.4.0")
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
          fw.set_spark_speed(0.45);
          fw.set_hysteresis(0.74);
          window.addEventListener("resize", () => {
            fitBg();
            fw.resize(bw, bh);
          }, { passive: true });
          const mem = fw.memory;
          const nOff = fw.nodes_ptr() >>> 2;
          let last = performance.now();
          const tick = (now) => {
            if (!document.hidden) {
              const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
              last = now;
              fw.step(dt);
              const n = fw.node_count();
              const f32 = new Float32Array(mem.buffer);
              bgCtx.clearRect(0, 0, bw, bh);
              const isLight = prefs.theme === "light";
              bgCtx.fillStyle = isLight ? "rgba(2, 132, 199, 0.22)" : "rgba(0, 229, 255, 0.24)";
              for (let i = 0; i < n; i += 1) {
                const o = nOff + i * 6;
                const x = f32[o];
                const y = f32[o + 1];
                const act = f32[o + 2];
                const r = 1.1 + act * 1.4;
                bgCtx.beginPath();
                bgCtx.arc(x, y, r, 0, Math.PI * 2);
                bgCtx.fill();
              }
            }
            window.requestAnimationFrame(tick);
          };
          window.requestAnimationFrame(tick);
        })
        .catch(() => { /* optional decorative canvas */ });
    }
  }

  /* Helpers */
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const setTxt = (id, val) => {
    const n = document.getElementById(id);
    if (n) n.textContent = String(val);
  };

  const fmtUsd = (n) => `$${Math.round(Number(n) || 0).toLocaleString("en-US")}`;
  const fmtScaled = (val, unit) => {
    let v = Number(val) || 0;
    let u = unit || "";
    if (u === "Gbps" && v >= 1000) {
      v /= 1000;
      u = "Tbps";
    }
    const num = v >= 10000 ? Math.round(v).toLocaleString("en-US")
      : v >= 100 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 })
      : v >= 10 ? v.toFixed(1)
      : v.toFixed(2);
    return `${num} ${u}`.trim();
  };

  /* DOM handles */
  const statusPill = document.getElementById("ndaStatusPill");
  const gateSection = document.getElementById("ndaGateSection");
  const workbench = document.getElementById("ndaWorkbench");
  const tokenForm = document.getElementById("ndaTokenForm");
  const tokenInput = document.getElementById("ndaTokenInput");
  const tokenVisBtn = document.getElementById("tokenVisBtn");
  const unlockBtn = document.getElementById("ndaUnlockBtn");
  const gateStatus = document.getElementById("ndaGateStatus");
  const scopeLinks = document.getElementById("ndaScopeLinks");
  const clearEl = (node) => {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  };

  const setGateStatus = (msg, kind) => {
    if (!gateStatus) return;
    gateStatus.hidden = !msg;
    gateStatus.textContent = msg || "";
    gateStatus.className = "nda-status" + (kind ? ` is-${kind}` : "");
  };

  if (tokenVisBtn && tokenInput) {
    tokenVisBtn.addEventListener("click", () => {
      const showing = tokenInput.type === "text";
      tokenInput.type = showing ? "password" : "text";
      tokenVisBtn.textContent = showing ? "Show" : "Hide";
      tokenVisBtn.setAttribute("aria-pressed", String(!showing));
    });
  }

  /* Active unlocked state */
  let activeCatalog = null;
  let activeMeta = null;
  let activeCategory = "all";
  let selectedTierId = "";

  const computeQuote = (tier) => {
    const sitesEl = document.getElementById("cfgSitesSlider");
    const termEl = document.getElementById("cfgTermSelect");
    const hwEl = document.getElementById("cfgTurnkeyHw");
    const pilotEl = document.getElementById("cfgIncludePilot");
    const rmaEl = document.getElementById("cfgIncludeRma");
    const sreEl = document.getElementById("cfgIncludeSre");

    const units = Math.max(1, Number(sitesEl ? sitesEl.value : 1) || 1);
    const termYears = Math.max(1, Number(termEl ? termEl.value : 3) || 3);
    const turnkeyHw = hwEl ? hwEl.checked : true;
    const includePilot = pilotEl ? pilotEl.checked : true;
    const includeRma = rmaEl ? rmaEl.checked : true;
    const includeSre = sreEl ? sreEl.checked : false;

    const termDisc = termYears >= 3 ? 0.10 : 0.0;
    const volDisc = units >= 5 ? 0.15 : 0.0;

    const hwTotal = (turnkeyHw && tier.tier_id !== "cpu_only") ? tier.turnkey_hw_usd * units : 0;
    const pilotGross = includePilot ? tier.pilot_90d_usd : 0;
    const pilotCredit = includePilot ? -pilotGross : 0;
    const nreTotal = Math.round(tier.nre_usd * (1 + 0.25 * (units - 1)));
    const swAnnualList = tier.annual_sw_license_usd * units;
    const swAnnualNet = Math.round(swAnnualList * (1 - termDisc) * (1 - volDisc));
    const swTermTotal = swAnnualNet * termYears;
    const rmaTotal = (includeRma && tier.tier_id !== "cpu_only") ? tier.nbd_rma_yr_usd * units * termYears : 0;
    const sreTotal = includeSre ? Math.round((tier.managed_sre_yr_usd + 3000 * (units - 1)) * termYears) : 0;

    const totalOutlay = hwTotal + pilotGross + pilotCredit + nreTotal + swTermTotal + rmaTotal + sreTotal;
    const fleetPrimary = tier.primary_throughput_val * units;
    const fleetSecondary = tier.secondary_throughput_val * units;
    const fleetWatts = tier.system_watts * units;
    const fleetKw = fleetWatts / 1000.0;
    const fleetCores = (tier.compute_cores || 0) * units;

    return {
      units,
      termYears,
      turnkeyHw,
      includePilot,
      includeRma,
      includeSre,
      termDisc,
      volDisc,
      hwTotal,
      pilotGross,
      pilotCredit,
      nreTotal,
      swAnnualNet,
      swTermTotal,
      rmaTotal,
      sreTotal,
      totalOutlay,
      fleetPrimary,
      fleetSecondary,
      fleetWatts,
      fleetKw,
      fleetCores
    };
  };

  const drawThroughputChart = () => {
    const canvas = document.getElementById("prodTpCanvas");
    if (!canvas || !activeCatalog) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 960;
    const cssH = 290;
    canvas.width = Math.max(1, Math.floor(cssW * dpr));
    canvas.height = Math.max(1, Math.floor(cssH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = prefs.theme === "light";
    const bg = isLight ? "#f8fafc" : "#080d16";
    const gridCol = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.14)";
    const txtCol = isLight ? "#0f172a" : "#e2e8f0";
    const mutCol = isLight ? "#475569" : "#94a3b8";
    const cyan = isLight ? "#0284c7" : "#00e5ff";
    const green = isLight ? "#059669" : "#34d399";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cssW, cssH);

    const tiers = activeCatalog.tiers || [];
    if (!tiers.length) return;

    // Log-scale horizontal bar chart so single-card -> enterprise rack pod scale is legible
    const vals = tiers.map((t) => Math.max(0.01, Number(t.primary_throughput_val) || 0.01));
    const maxLog = Math.log10(Math.max(...vals) * 1.35);
    const minLog = Math.min(0, Math.log10(Math.min(...vals) * 0.7));
    const spanLog = Math.max(0.5, maxLog - minLog);

    const leftPad = Math.min(185, Math.max(130, cssW * 0.22));
    const rightPad = 128;
    const topPad = 24;
    const botPad = 22;
    const plotW = Math.max(80, cssW - leftPad - rightPad);
    const plotH = cssH - topPad - botPad;
    const rowH = plotH / tiers.length;

    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = mutCol;
    ctx.textAlign = "left";
    ctx.fillText(`Log-Scale ${activeCatalog.primary_metric} (${activeCatalog.primary_unit}) Across All Hardware Tiers`, leftPad, 14);

    // Vertical grid ticks
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g += 1) {
      const gx = leftPad + (plotW * g) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, topPad);
      ctx.lineTo(gx, cssH - botPad);
      ctx.stroke();
    }

    tiers.forEach((t, i) => {
      const y = topPad + i * rowH;
      const barH = Math.max(8, rowH - 8);
      const barY = y + (rowH - barH) / 2;
      const norm = Math.max(0.04, Math.min(1, (Math.log10(vals[i]) - minLog) / spanLog));
      const barW = norm * plotW;
      const isSel = t.tier_id === selectedTierId;

      ctx.fillStyle = isSel ? cyan : mutCol;
      ctx.font = `${isSel ? "600 " : ""}11px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = "right";
      ctx.fillText(t.short_name, leftPad - 10, barY + barH * 0.78);

      ctx.fillStyle = isSel ? green : cyan;
      ctx.globalAlpha = isSel ? 0.95 : 0.62;
      ctx.fillRect(leftPad, barY, barW, barH);
      ctx.globalAlpha = 1;

      ctx.fillStyle = isSel ? txtCol : mutCol;
      ctx.textAlign = "left";
      ctx.fillText(t.primary_throughput_display, leftPad + barW + 8, barY + barH * 0.78);
    });
  };

  repaintChart = drawThroughputChart;
  window.addEventListener("resize", () => {
    if (repaintChart) repaintChart();
  }, { passive: true });

  const renderConfigurator = () => {
    if (!activeCatalog) return;
    const tier = activeCatalog.tiers.find((t) => t.tier_id === selectedTierId) || activeCatalog.tiers[0];
    if (!tier) return;
    const q = computeQuote(tier);

    setTxt("cfgSitesVal", `${q.units} ${q.units === 1 ? "unit / site" : "units / sites"}`);
    setTxt("cfgSummaryTitle", `${activeCatalog.vertical_name} · ${tier.name}`);
    setTxt("cfgSummarySub", `${tier.product_sku} · ${tier.hw_class}`);
    setTxt("cfgKpiPrimary", fmtScaled(q.fleetPrimary, activeCatalog.primary_unit));
    setTxt("cfgKpiPrimaryLbl", `Fleet ${activeCatalog.primary_metric} (${q.units}×)`);
    setTxt("cfgKpiSecondary", fmtScaled(q.fleetSecondary, activeCatalog.secondary_unit));
    setTxt("cfgKpiSecondaryLbl", `Fleet ${activeCatalog.secondary_metric}`);
    setTxt("cfgKpiPower", `${q.fleetKw.toFixed(2)} kW (${Math.round(q.fleetWatts * 3.412).toLocaleString("en-US")} BTU/hr)`);
    setTxt("cfgKpiPowerLbl", `${q.fleetCores.toLocaleString("en-US")} ${activeCatalog.core_label || "accelerator cores"} · ~${tier.est_latency_us} µs p50`);
    setTxt("cfgKpiTotal", fmtUsd(q.totalOutlay));
    setTxt("cfgKpiTotalLbl", `${q.termYears}-Year All-In (${q.turnkeyHw && tier.tier_id !== "cpu_only" ? "Turnkey HW + SW" : "Software-Led / BYO HW"})`);

    const listEl = document.getElementById("cfgLineItems");
    if (listEl) {
      clearEl(listEl);
      const addRow = (lbl, val, isTotal) => {
        const li = el("li", isTotal ? "cfg-total-row" : "");
        li.appendChild(el("span", "", lbl));
        li.appendChild(el("strong", "", val));
        listEl.appendChild(li);
      };
      addRow(
        q.turnkeyHw && tier.tier_id !== "cpu_only"
          ? `Turnkey Hardware + Domain I/O Kit (${q.units}× ${tier.short_name})`
          : "Hardware CapEx (BYO Direct / Zero-HW Shadow)",
        fmtUsd(q.hwTotal)
      );
      if (q.includePilot) {
        addRow("90-Day Pilot Engagement (100% Credited to Year-1 License)", `${fmtUsd(q.pilotGross)} → $0 Net`);
      }
      addRow(`Integration & Site Validation NRE (${q.units}× site rollout)`, fmtUsd(q.nreTotal));
      const discTags = [];
      if (q.termDisc > 0) discTags.push("-10% 3yr+");
      if (q.volDisc > 0) discTags.push("-15% 5+ units");
      const discStr = discTags.length ? ` [${discTags.join(", ")}]` : "";
      addRow(`${q.termYears}-Year Software License (${fmtUsd(q.swAnnualNet)}/yr${discStr})`, fmtUsd(q.swTermTotal));
      if (q.rmaTotal > 0) {
        addRow(`NBD Cold-Spare Hardware RMA (${q.termYears} yrs)`, fmtUsd(q.rmaTotal));
      }
      if (q.sreTotal > 0) {
        addRow(`24×7 Dedicated Managed Causal SRE (${q.termYears} yrs)`, fmtUsd(q.sreTotal));
      }
      addRow(`Total ${q.termYears}-Year Program Investment`, fmtUsd(q.totalOutlay), true);
    }
  };

  const renderCardsAndTable = () => {
    if (!activeCatalog) return;
    const gridEl = document.getElementById("prodCardsGrid");
    const tbodyEl = document.getElementById("prodMatrixBody");
    const tiers = activeCatalog.tiers.filter(
      (t) => activeCategory === "all" || t.category === activeCategory
    );

    if (gridEl) {
      clearEl(gridEl);
      tiers.forEach((t) => {
        const card = el("article", `prod-card${t.tier_id === selectedTierId ? " is-selected" : ""}`);

        const top = el("div", "prod-card-top");
        top.appendChild(el("span", "prod-cat-tag", `${String(t.order).padStart(2, "0")} · ${t.category_label}`));
        if (t.badge) top.appendChild(el("span", "prod-badge", t.badge));
        card.appendChild(top);

        card.appendChild(el("h3", "", t.name));
        card.appendChild(el("div", "prod-sku-line", `${t.product_sku} · ${t.evidence_badge}`));
        card.appendChild(el("p", "prod-hw-spec", `${t.silicon_spec}. ${t.memory_fabric}.`));

        const tpBox = el("div", "prod-tp-box");
        const tpRow = el("div", "prod-tp-row");
        tpRow.appendChild(el("span", "prod-tp-main", t.primary_throughput_display));
        tpRow.appendChild(el("span", "prod-tp-sec", t.secondary_throughput_display));
        tpBox.appendChild(tpRow);
        tpBox.appendChild(el("div", "prod-tp-label", `${activeCatalog.primary_metric} · ${activeCatalog.secondary_metric}`));
        const meter = document.createElement("progress");
        meter.className = "prod-meter";
        meter.max = 100;
        meter.value = Math.max(4, Math.round(Math.log10(Math.max(1, t.throughput_pct_of_max)) * 50));
        meter.setAttribute("aria-label", `${t.name} relative throughput`);
        tpBox.appendChild(meter);
        card.appendChild(tpBox);

        const dl = el("dl", "prod-specs-dl");
        const addSpec = (k, v) => {
          dl.appendChild(el("dt", "", k));
          dl.appendChild(el("dd", "", v));
        };
        addSpec("Power / Acoustics", `${t.system_watts.toLocaleString("en-US")} W · ${t.acoustics_dba} dBA`);
        addSpec("Efficiency", t.efficiency_per_kw_display);
        addSpec("Latency p50", `~${t.est_latency_us} µs`);
        addSpec("Pilot (90-Day)", `${fmtUsd(t.pilot_90d_usd)} (100% credit)`);
        card.appendChild(dl);

        card.appendChild(el("p", "prod-hw-spec", t.deployment_note));

        const foot = el("div", "prod-card-foot");
        const pCol = el("div", "prod-price-col");
        pCol.appendChild(el("span", "prod-price-main", `${fmtUsd(t.annual_sw_license_usd)} / yr SW`));
        pCol.appendChild(el("span", "prod-price-sub", t.turnkey_hw_usd > 0 ? `+ ${fmtUsd(t.turnkey_hw_usd)} Turnkey HW (or BYO)` : "Zero HW CapEx (BYO Host)"));
        foot.appendChild(pCol);

        const selBtn = el("button", "prod-select-btn", t.tier_id === selectedTierId ? "Selected ✓" : "Configure →");
        selBtn.type = "button";
        selBtn.addEventListener("click", () => {
          selectedTierId = t.tier_id;
          const selEl = document.getElementById("cfgTierSelect");
          if (selEl) selEl.value = selectedTierId;
          renderCardsAndTable();
          renderConfigurator();
          drawThroughputChart();
        });
        foot.appendChild(selBtn);
        card.appendChild(foot);
        gridEl.appendChild(card);
      });
    }

    if (tbodyEl) {
      clearEl(tbodyEl);
      activeCatalog.tiers.forEach((t) => {
        const tr = el("tr", t.tier_id === selectedTierId ? "is-selected" : "");
        tr.appendChild(el("td", "", `${String(t.order).padStart(2, "0")} · ${t.name}`));
        tr.appendChild(el("td", "", t.category_label));
        tr.appendChild(el("td", "num", `${t.asics} ASIC / ${(t.compute_cores || 0).toLocaleString("en-US")}c`));
        tr.appendChild(el("td", "num", t.primary_throughput_display));
        tr.appendChild(el("td", "num", t.secondary_throughput_display));
        tr.appendChild(el("td", "num", `${t.system_watts.toLocaleString("en-US")} W`));
        tr.appendChild(el("td", "num", t.turnkey_hw_usd > 0 ? fmtUsd(t.turnkey_hw_usd) : "BYO ($0)"));
        tr.appendChild(el("td", "num", fmtUsd(t.annual_sw_license_usd)));
        tr.appendChild(el("td", "num", fmtUsd(t.all_in_3yr_turnkey_usd)));
        const provTd = el("td", "");
        provTd.appendChild(el("span", `prod-prov-pill${t.evidence_badge === "MEASURED BENCH" ? " is-bench" : ""}`, t.evidence_badge));
        tr.appendChild(provTd);
        tbodyEl.appendChild(tr);
      });
    }
  };

  const exportQuoteMarkdown = () => {
    if (!activeCatalog || !activeMeta) return;
    const tier = activeCatalog.tiers.find((t) => t.tier_id === selectedTierId) || activeCatalog.tiers[0];
    const q = computeQuote(tier);
    const lines = [
      `# alphasort ${activeCatalog.vertical_name} (${activeCatalog.sku}) — NDA Product Stack & Hardware Quote`,
      "",
      `- **NDA Reference:** ${activeMeta.nda_id} (${activeMeta.licensee})`,
      `- **Selected Hardware Tier:** ${tier.name} (\`${tier.product_sku}\`)`,
      `- **Units / Sites:** ${q.units} | **Term:** ${q.termYears} years | **Mode:** ${q.turnkeyHw && tier.tier_id !== "cpu_only" ? "Turnkey Hardware + Software" : "Software-Led / BYO Hardware"}`,
      `- **Fleet End-User Throughput:** ${fmtScaled(q.fleetPrimary, activeCatalog.primary_unit)} (${activeCatalog.primary_metric}) · ${fmtScaled(q.fleetSecondary, activeCatalog.secondary_unit)} (${activeCatalog.secondary_metric})`,
      `- **Fleet Power & Compute:** ${q.fleetKw.toFixed(2)} kW · ${q.fleetCores.toLocaleString("en-US")} ${activeCatalog.core_label || "accelerator cores"} · ~${tier.est_latency_us} µs p50`,
      `- **Total ${q.termYears}-Year Program Outlay:** ${fmtUsd(q.totalOutlay)}`,
      "",
      "## Full 11-Tier Hardware & Throughput Comparison",
      "",
      `| Tier | Hardware | ${activeCatalog.primary_metric} | ${activeCatalog.secondary_metric} | Power | Turnkey HW | SW License / Yr | 3-Yr All-In |`,
      "|---|---|---:|---:|---:|---:|---:|---:|",
      ...activeCatalog.tiers.map(
        (t) => `| ${t.order} | ${t.name} | ${t.primary_throughput_display} | ${t.secondary_throughput_display} | ${t.system_watts} W | ${t.turnkey_hw_usd > 0 ? fmtUsd(t.turnkey_hw_usd) : "BYO"} | ${fmtUsd(t.annual_sw_license_usd)} | ${fmtUsd(t.all_in_3yr_turnkey_usd)} |`
      ),
      "",
      "## Provenance & Methodology",
      activeCatalog.anchor_provenance,
      activeCatalog.methodology_note
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alphasort-${slug}-product-quote.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderUnlocked = ({ meta, briefing }) => {
    activeMeta = meta;
    activeCatalog = briefing.products;
    if (!activeCatalog || !Array.isArray(activeCatalog.tiers) || !activeCatalog.tiers.length) {
      throw new Error("Decrypted vault does not contain a product catalog.");
    }

    if (gateSection) gateSection.hidden = true;
    if (workbench) workbench.hidden = false;
    if (statusPill) {
      statusPill.textContent = `NDA Authorized · ${meta.nda_id}`;
      statusPill.classList.remove("v-pill-lock");
      statusPill.classList.add("v-pill-unlocked");
    }

    const sessionMeta = document.getElementById("ndaSessionMeta");
    if (sessionMeta) {
      clearEl(sessionMeta);
      sessionMeta.appendChild(el("span", "v-pill v-pill-unlocked", `NDA: ${meta.nda_id}`));
      sessionMeta.appendChild(el("span", "v-pill", `Licensee: ${meta.licensee}`));
      sessionMeta.appendChild(el("span", "v-pill v-pill-accent", `${activeCatalog.sku} · ${activeCatalog.tiers.length} Hardware Tiers`));
    }

    /* Authorized vertical product switcher + NDA Theory & Docs deep-links */
    const switcher = document.getElementById("vSwitcher");
    if (switcher) {
      clearEl(switcher);
      const scopes = Array.isArray(meta.scopes) ? meta.scopes : [];
      const navLabels = briefing.nav_labels || {};
      if (scopes.includes("mcp-docs")) {
        const th = el("a", "v-switch-pill", `${navLabels.theory || "Causal Theory & Papers"} →`);
        th.href = "../../../mcp-docs/#page=causal-theory-papers";
        switcher.appendChild(th);
        const md = el("a", "v-switch-pill", navLabels["mcp-docs"] || "Protocol Docs");
        md.href = "../../../mcp-docs/";
        switcher.appendChild(md);
      }
      scopes.forEach((sc) => {
        if (!VERTICAL_NAMES[sc]) return;
        const a = el("a", `v-switch-pill${sc === slug ? " is-active" : ""}`, VERTICAL_NAMES[sc]);
        a.href = `../../${sc}/products/index.html`;
        switcher.appendChild(a);
      });
    }

    /* Hero summary KPI strip */
    const recTier = activeCatalog.tiers.find((t) => t.tier_id === activeCatalog.recommended_tier) || activeCatalog.tiers[5];
    const entTier = activeCatalog.tiers[activeCatalog.tiers.length - 1];
    const cpuTier = activeCatalog.tiers[0];
    setTxt("prodStatPilot", `${fmtUsd(cpuTier.pilot_90d_usd)} · 90-Day`);
    setTxt("prodStatPilotSub", "100% credited to Year-1 software license");
    setTxt("prodStatRec", recTier.primary_throughput_display);
    setTxt("prodStatRecSub", `Recommended: ${recTier.short_name} (${recTier.secondary_throughput_display})`);
    setTxt("prodStatEnt", entTier.primary_throughput_display);
    setTxt("prodStatEntSub", `${entTier.short_name} (${entTier.secondary_throughput_display} · ${(entTier.compute_cores || 0).toLocaleString("en-US")}c)`);
    setTxt("prodStatRange", `${activeCatalog.tiers.length} Form Factors`);
    setTxt("prodStatRangeSub", activeCatalog.range_summary || "Shadow Pilot → Single Card → Workstation → 6U Rack");

    setTxt("prodMatrixPrimaryTh", activeCatalog.primary_metric);
    setTxt("prodMatrixSecondaryTh", activeCatalog.secondary_metric);
    setTxt("prodDomainKitNote", `Included Domain I/O Kit: ${activeCatalog.domain_kit_desc}`);
    setTxt("prodAnchorProv", `${activeCatalog.anchor_provenance} ${activeCatalog.methodology_note}`);

    /* License stack checklist */
    const licList = document.getElementById("prodLicenseList");
    if (licList) {
      clearEl(licList);
      (activeCatalog.license_stack || []).forEach((item) => {
        licList.appendChild(el("li", "", item));
      });
    }

    /* Optional vertical sub-SKUs */
    const subSec = document.getElementById("prodSubSkuSection");
    const subGrid = document.getElementById("prodSubSkuGrid");
    const subs = activeCatalog.sub_products || [];
    if (subSec && subGrid) {
      if (subs.length > 0) {
        subSec.hidden = false;
        clearEl(subGrid);
        subs.forEach((sp) => {
          const c = el("article", "prod-subsku-card");
          c.appendChild(el("span", "v-pill v-pill-accent", sp.sku));
          c.appendChild(el("h3", "", sp.name));
          c.appendChild(el("p", "", `Pilot ${fmtUsd(sp.pilot_usd)} · NRE ${fmtUsd(sp.nre_usd)} · SW ${fmtUsd(sp.annual_license_usd)}/yr · Est. Benefit ${fmtUsd(sp.est_annual_benefit_usd)}/yr`));
          subGrid.appendChild(c);
        });
      } else {
        subSec.hidden = true;
      }
    }

    /* Populate configurator tier select */
    selectedTierId = recTier.tier_id;
    const tierSelect = document.getElementById("cfgTierSelect");
    if (tierSelect) {
      clearEl(tierSelect);
      activeCatalog.tiers.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = t.tier_id;
        opt.textContent = `${String(t.order).padStart(2, "0")} · ${t.name} (${t.primary_throughput_display})`;
        tierSelect.appendChild(opt);
      });
      tierSelect.value = selectedTierId;
    }

    renderCardsAndTable();
    renderConfigurator();
    drawThroughputChart();
    renderB2bSimulator();
  };

  /* Prospect-Safe 8-Stage B2B Delivery, Commissioning & Burn-In Simulator */
  let activeB2bMotion = "push";
  let b2bSimSec = null;
  const renderB2bSimulator = () => {
    if (!workbench || !activeCatalog || !activeCatalog.b2b_scenarios) return;
    if (!b2bSimSec || !b2bSimSec.isConnected) {
      b2bSimSec = el("section", "prod-section prod-b2b-section");
      workbench.appendChild(b2bSimSec);
    }
    const sec = b2bSimSec;
    clearEl(sec);
    const scMap = activeCatalog.b2b_scenarios;
    const sc = scMap[activeB2bMotion] || scMap.push;
    if (!sc) return;

    const head = el("div", "prod-b2b-head");
    const hLeft = el("div", "");
    hLeft.appendChild(el("p", "section-kicker", "Idealized B2B Delivery, Commissioning & Burn-In Simulator"));
    hLeft.appendChild(el("h2", "", sc.title));
    head.appendChild(hLeft);

    const ctrl = el("div", "prod-b2b-controls");
    [
      ["push", "Push (Outbound)"],
      ["pull", "Pull (Inbound/RFP)"],
      ["hybrid", "Hybrid Co-Sell"],
    ].forEach(([mKey, mLbl]) => {
      const b = el("button", `v-switch-pill${activeB2bMotion === mKey ? " is-active" : ""}`, mLbl);
      b.type = "button";
      b.addEventListener("click", () => {
        activeB2bMotion = mKey;
        renderB2bSimulator();
      });
      ctrl.appendChild(b);
    });
    const expBtn = el("button", "btn btn-secondary btn-sm", "Expand All 8");
    expBtn.type = "button";
    expBtn.addEventListener("click", () => {
      sec.querySelectorAll("details.prod-b2b-stage").forEach((d) => { d.open = true; });
    });
    ctrl.appendChild(expBtn);

    const dlBtn = el("button", "btn btn-primary btn-sm", "Export Playbook (.md)");
    dlBtn.type = "button";
    dlBtn.addEventListener("click", () => {
      const lines = [
        `# ${sc.title}`,
        "",
        `> ${sc.simulation_badge}`,
        `> Motion: ${sc.motion.label}`,
        `- Safety Boundary: ${sc.safety_boundary}`,
        "",
      ];
      (sc.stages || []).forEach((st) => {
        lines.push(`## Stage ${st.stage}: ${st.title} (${st.window})`);
        lines.push(`Owner: ${st.owner} | Goal: ${st.goal}`);
        (st.operator_actions || []).forEach((a) => lines.push(`- [ ] ${a}`));
        lines.push(`Exit Gate: ${st.exit_gate}`);
        lines.push(`Commercial Trigger: ${st.commercial_trigger}`);
        lines.push("");
      });
      const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `alphasort_b2b_lifecycle_${slug}_${activeB2bMotion}.md`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 250);
    });
    ctrl.appendChild(dlBtn);
    head.appendChild(ctrl);
    sec.appendChild(head);

    sec.appendChild(el("div", "prod-b2b-banner", sc.simulation_badge));
    sec.appendChild(el("p", "prod-b2b-posture", `${sc.motion.short_label} Posture: ${sc.motion.operator_posture}`));
    sec.appendChild(el("p", "prod-b2b-safety", `Safety Boundary: ${sc.safety_boundary}`));

    const econ = sc.economics || {};
    const kpis = el("div", "prod-hero-meta");
    [
      [fmtUsd(econ.entry_pilot_usd), "90-Day Pilot (100% Credit)"],
      [`${fmtUsd(econ.target_yr1_acv_usd)}/yr`, "Target Year-1 ACV"],
      [fmtUsd(econ.turnkey_hw_usd), "Est. Turnkey HW"],
      [fmtUsd(econ.yr3_expansion_pot_usd), `3-Yr Account Pool (${econ.sales_cycle_days}d)`],
    ].forEach(([v, l]) => {
      const box = el("div", "prod-meta-box");
      box.appendChild(el("strong", "", v));
      box.appendChild(el("span", "", l));
      kpis.appendChild(box);
    });
    sec.appendChild(kpis);

    // Cashflow table
    const cfDet = el("details", "prod-b2b-stage");
    cfDet.open = true;
    const cfSum = el("summary");
    cfSum.appendChild(el("span", "", "Simulated Milestone Cash-Flow Schedule (M1 → M5)"));
    cfSum.appendChild(el("span", "prod-b2b-win", "Unit Economics"));
    cfDet.appendChild(cfSum);
    const cfBody = el("div", "prod-b2b-body");
    const tblWrap = el("div", "data-table-wrap");
    const tbl = el("table", "prod-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    ["Milestone", "Window", "Simulated Cash-In", "Commercial Trigger"].forEach((h) => hr.appendChild(el("th", "", h)));
    thead.appendChild(hr);
    tbl.appendChild(thead);
    const tb = document.createElement("tbody");
    (econ.cashflow_schedule || []).forEach((r) => {
      const tr = document.createElement("tr");
      tr.appendChild(el("td", "", r.milestone));
      tr.appendChild(el("td", "", r.timing));
      tr.appendChild(el("td", "num", fmtUsd(r.cash_in_usd)));
      tr.appendChild(el("td", "", r.event));
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    tblWrap.appendChild(tbl);
    cfBody.appendChild(tblWrap);
    cfDet.appendChild(cfBody);
    sec.appendChild(cfDet);

    // 8 Stages
    const storeKey = `as_prod_b2b_v1_${slug}`;
    let checks = {};
    try { checks = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch (_e) { checks = {}; }
    (sc.stages || []).forEach((st) => {
      const det = el("details", "prod-b2b-stage");
      if (st.stage === 1) det.open = true;
      const sum = el("summary");
      sum.appendChild(el("span", "", `Stage ${st.stage} · ${st.title}`));
      sum.appendChild(el("span", "prod-b2b-win", st.window));
      det.appendChild(sum);

      const bd = el("div", "prod-b2b-body");
      bd.appendChild(el("p", "prod-b2b-meta", `Owner: ${st.owner} — ${st.goal}`));
      bd.appendChild(el("h4", "", "Execution Checklist"));
      const ul = el("ul", "prod-b2b-checks");
      (st.operator_actions || []).forEach((act, idx) => {
        const k = `s${st.stage}_a${idx}`;
        const li = document.createElement("li");
        const lbl = el("label", `prod-b2b-chk${checks[k] ? " is-checked" : ""}`);
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = Boolean(checks[k]);
        cb.addEventListener("change", () => {
          checks[k] = cb.checked;
          try { localStorage.setItem(storeKey, JSON.stringify(checks)); } catch (_e) {}
          lbl.classList.toggle("is-checked", cb.checked);
        });
        lbl.appendChild(cb);
        lbl.appendChild(el("span", "", act));
        li.appendChild(lbl);
        ul.appendChild(li);
      });
      bd.appendChild(ul);
      bd.appendChild(el("h4", "", "Tangible Deliverables & BOM"));
      const dl = el("ul", "prod-b2b-list");
      (st.deliverables || []).forEach((d) => dl.appendChild(el("li", "", d)));
      bd.appendChild(dl);
      bd.appendChild(el("div", "prod-b2b-gate", `Exit Gate: ${st.exit_gate}`));
      bd.appendChild(el("div", "prod-b2b-trig", `Commercial Trigger: ${st.commercial_trigger}`));
      det.appendChild(bd);
      sec.appendChild(det);
    });

    // Exhibit A + Objections
    const exDet = el("details", "prod-b2b-stage");
    const exSum = el("summary");
    exSum.appendChild(el("span", "", "Exhibit A: Burn-In Acceptance Gates, Buyer Committee & Objections"));
    exSum.appendChild(el("span", "prod-b2b-win", `${(sc.acceptance_criteria || []).length} gates`));
    exDet.appendChild(exSum);
    const exB = el("div", "prod-b2b-body");
    exB.appendChild(el("h4", "", "Buyer Committee"));
    const bu = el("ul", "prod-b2b-list");
    (sc.buyer_committee || []).forEach((b) => bu.appendChild(el("li", "", b)));
    exB.appendChild(bu);
    exB.appendChild(el("h4", "", "Quantitative Burn-In Acceptance Criteria"));
    const au = el("ul", "prod-b2b-list");
    (sc.acceptance_criteria || []).forEach((ac) => au.appendChild(el("li", "", ac)));
    exB.appendChild(au);
    exB.appendChild(el("h4", "", "Common Objections & Rebuttals"));
    (sc.objections || []).forEach((o) => {
      const ob = el("div", "prod-b2b-obj");
      ob.appendChild(el("strong", "", `"${o.objection}"`));
      ob.appendChild(el("p", "", o.rebuttal));
      exB.appendChild(ob);
    });
    exDet.appendChild(exB);
    sec.appendChild(exDet);
  };

  /* Bind interactive controls once */
  document.querySelectorAll("[data-prod-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.getAttribute("data-prod-cat") || "all";
      document.querySelectorAll("[data-prod-cat]").forEach((b) => {
        const act = b === btn;
        b.classList.toggle("is-active", act);
        b.setAttribute("aria-pressed", String(act));
      });
      renderCardsAndTable();
    });
  });

  const cfgTierSelect = document.getElementById("cfgTierSelect");
  if (cfgTierSelect) {
    cfgTierSelect.addEventListener("change", () => {
      selectedTierId = cfgTierSelect.value;
      renderCardsAndTable();
      renderConfigurator();
      drawThroughputChart();
    });
  }

  ["cfgSitesSlider", "cfgTermSelect", "cfgTurnkeyHw", "cfgIncludePilot", "cfgIncludeRma", "cfgIncludeSre"].forEach((id) => {
    const n = document.getElementById(id);
    if (n) {
      n.addEventListener("input", renderConfigurator);
      n.addEventListener("change", renderConfigurator);
    }
  });

  const exportBtn = document.getElementById("exportQuoteBtn");
  if (exportBtn) exportBtn.addEventListener("click", exportQuoteMarkdown);

  const printBtn = document.getElementById("printBriefBtn");
  if (printBtn) printBtn.addEventListener("click", () => window.print());

  const lockBtn = document.getElementById("lockSessionBtn");
  if (lockBtn) {
    lockBtn.addEventListener("click", () => {
      if (vault) vault.clearSessionToken();
      activeCatalog = null;
      activeMeta = null;
      [
        "cfgLineItems", "prodCardsGrid", "prodMatrixBody", "ndaSessionMeta",
        "vSwitcher", "prodLicenseList", "prodSubSkuGrid", "cfgTierSelect"
      ].forEach((id) => {
        clearEl(document.getElementById(id));
      });
      if (b2bSimSec) {
        b2bSimSec.remove();
        b2bSimSec = null;
      }
      const chartCanvas = document.getElementById("prodTpCanvas");
      if (chartCanvas && chartCanvas.getContext) {
        const ctx = chartCanvas.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
      }
      if (workbench) workbench.hidden = true;
      if (gateSection) gateSection.hidden = false;
      if (statusPill) {
        statusPill.textContent = "NDA Token Required";
        statusPill.classList.remove("v-pill-unlocked");
        statusPill.classList.add("v-pill-lock");
      }
      if (tokenInput) tokenInput.value = "";
      setGateStatus("Session locked and decrypted buffers purged.", "info");
    });
  }

  const attemptUnlock = async (rawToken, silent = false) => {
    if (!vault) {
      setGateStatus("Vault engine failed to initialize.", "error");
      return;
    }
    if (unlockBtn) unlockBtn.disabled = true;
    if (scopeLinks) clearEl(scopeLinks);
    try {
      const res = await vault.unlockVertical({
        token: rawToken,
        slug,
        basePath: "../../../",
        authEndpoint: cfg.ndaAuthEndpoint || "",
        onProgress: (m) => { if (!silent) setGateStatus(m, "info"); }
      });
      setGateStatus("", "");
      renderUnlocked(res);
    } catch (err) {
      if (!silent) {
        setGateStatus(err && err.message ? err.message : "NDA authentication failed.", "error");
        if (err && err.code === "OUT_OF_SCOPE" && Array.isArray(err.authorizedScopes) && scopeLinks) {
          err.authorizedScopes.forEach((sc) => {
            if (!VERTICAL_NAMES[sc]) return;
            const a = el("a", "v-switch-pill", `Open ${VERTICAL_NAMES[sc]} Products`);
            a.href = `../../${sc}/products/index.html`;
            scopeLinks.appendChild(a);
          });
        }
      }
    } finally {
      if (unlockBtn) unlockBtn.disabled = false;
    }
  };

  if (tokenForm && tokenInput) {
    tokenForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      attemptUnlock(tokenInput.value, false);
    });
  }

  /* Auto-unlock seamlessly from URL fragment or existing NDA sessionStorage token */
  if (vault && slug) {
    const fragToken = vault.extractUrlFragmentToken();
    const sessToken = fragToken || vault.loadSessionToken();
    if (sessToken) {
      attemptUnlock(sessToken, !fragToken);
    }
  }
})();
