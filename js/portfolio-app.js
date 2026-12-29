/* alphasort — NDA Portfolio Executive Data Room Controller
 * Zero inline styles, strict CSP compatible, powered by decrypted portfolio.wasm.
 */
(() => {
  "use strict";

  const cfg = window.ALPHASORT_CONFIG || {};
  const vault = window.ALPHASORT_VAULT;
  const STORAGE_KEY = "alphasort_field_prefs_v1";

  let prefs = { theme: "dark" };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
  } catch (_err) { /* ignore */ }

  let repaintPort = null;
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
    if (repaintPort) repaintPort();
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
        scopes.filter((s) => s !== "portfolio").forEach((s) => {
          const isSc = s === "protocol" || s === "gateway" || s === "harness" || s === "mcp-docs";
          const a = el("a", "v-switch-pill", `Open ${s} →`);
          a.href = isSc ? `../${s}/` : `${s}/`;
          gateScopeLinks.appendChild(a);
        });
      }
    }
  };

  let activeResize = null;
  const cleanup = () => {
    if (activeResize) {
      window.removeEventListener("resize", activeResize);
      activeResize = null;
    }
    repaintPort = null;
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
      setGateStatus("Executive session locked and decrypted memory purged.", false);
    });
  }

  const mountPortfolio = (wasm, briefing, meta) => {
    cleanup();
    wasm.init();

    const titleEl = document.getElementById("portTitle");
    const subEl = document.getElementById("portSubtitle");
    if (titleEl) titleEl.textContent = briefing.title || "Portfolio Data Room";
    if (subEl) subEl.textContent = briefing.subtitle || "";

    const sessMeta = document.getElementById("ndaSessionMeta");
    if (sessMeta) {
      clear(sessMeta);
      [
        ["NDA:", meta.nda_id],
        ["Licensee:", `${meta.licensee} (${meta.role || "NDA"})`],
        ["Expires:", String(meta.expires_at || "").slice(0, 10)],
        ["Authorized:", `${(meta.scopes || []).filter((s) => s !== "portfolio" && s !== "protocol" && s !== "gateway" && s !== "harness" && s !== "mcp-docs").length}/14 verticals`]
      ].forEach(([k, v]) => {
        const sp = el("span");
        sp.appendChild(document.createTextNode(`${k} `));
        sp.appendChild(el("strong", "", v));
        sessMeta.appendChild(sp);
      });
    }

    const navStrip = document.getElementById("ndaNavStrip");
    if (navStrip) {
      clear(navStrip);
      const navLabels = briefing.nav_labels || {};
      const scopes = Array.isArray(meta.scopes) ? meta.scopes : [];
      const scLinks = [
        ["protocol", "../protocol/", navLabels.protocol || "protocol"],
        ["gateway", "../gateway/", navLabels.gateway || "gateway"],
        ["harness", "../harness/", navLabels.harness || "harness"],
        ["mcp-docs", "../mcp-docs/", navLabels["mcp-docs"] || "mcp-docs"],
        ["mcp-docs", "../mcp-docs/#page=b2b-commissioning-lifecycle", "B2B Commissioning Simulator"],
        ["mcp-docs", "../mcp-docs/#page=causal-theory-papers", navLabels.theory || "Causal Theory & Papers"],
        ["field-ops", "../field-ops/", "Field Ops GIS & Live CRM"],
      ].filter(([sc]) => scopes.includes(sc));
      if (scLinks.length) {
        navStrip.appendChild(el("span", "v-switch-label", "Dedicated NDA Architecture Showcases:"));
        scLinks.forEach(([_sc, href, label]) => {
          const a = el("a", "v-switch-pill", `${label} →`);
          a.href = href;
          navStrip.appendChild(a);
        });
      }
    }

    const hlBox = document.getElementById("portHighlights");
    if (hlBox) {
      clear(hlBox);
      (briefing.highlights || []).forEach((h) => {
        const tile = el("div", "econ-tile");
        tile.appendChild(el("div", "econ-tile-val", h.val));
        tile.appendChild(el("div", "econ-tile-lbl", h.label));
        hlBox.appendChild(tile);
      });
    }

    const canvas = document.getElementById("portCanvas");
    const ctx = canvas ? canvas.getContext("2d") : null;
    let cw = 960;
    let ch = 360;
    const fit = () => {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = Math.max(320, Math.floor(rect.width || 960));
      ch = Math.max(280, Math.floor(rect.height || 360));
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();

    const mem = wasm.memory;
    const mOff = wasm.months_ptr() >>> 2;
    const mLen = wasm.months_len();
    const sOff = wasm.summary_ptr() >>> 2;

    let activeSc = 0;
    let seriesAOn = true;
    let upsideOn = false;
    let seedM = 3.5;

    const paint = () => {
      if (!ctx) return;
      const f32 = new Float32Array(mem.buffer);
      const isLight = prefs.theme === "light";

      const setTxt = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
      const yr3Arr = f32[sOff + 2];
      const cumRev = f32[sOff + 3];
      const minCash = f32[sOff + 4];
      const endCash = f32[sOff + 5];
      const runway = f32[sOff + 6];
      const peakFte = Math.round(f32[sOff + 7]);
      const sitesY3 = Math.round(f32[sOff + 8]);

      setTxt("pkArr", `$${yr3Arr.toFixed(2)}M`);
      setTxt("pkArrSub", `${sitesY3} active sites · Y1 $${f32[sOff].toFixed(2)}M → Y2 $${f32[sOff + 1].toFixed(2)}M`);
      setTxt("pkRev", `$${cumRev.toFixed(2)}M`);
      setTxt("pkRevSub", `36-month cumulative recognized revenue`);
      setTxt("pkCash", `$${endCash.toFixed(2)}M`);
      setTxt("pkCashSub", `Min cash: $${minCash.toFixed(2)}M · Peak ${peakFte} FTEs`);
      setTxt("pkRunway", runway >= 35.9 ? "36+ mo (Funded)" : `${runway.toFixed(1)} mo`);
      setTxt("pkRunwaySub", `Seed $${seedM.toFixed(1)}M${seriesAOn && activeSc !== 3 ? " + $14.0M Series A @ M15" : " (Ex-Series A)"}`);

      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = isLight ? "rgba(248, 250, 252, 0.96)" : "rgba(5, 10, 19, 0.96)";
      ctx.fillRect(0, 0, cw, ch);

      const padL = 58;
      const padR = 20;
      const padT = 36;
      const padB = 34;
      const gw = Math.max(120, cw - padL - padR);
      const gh = Math.max(120, ch - padT - padB);

      ctx.font = "600 10.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = isLight ? "#334155" : "#cbd5e1";
      ctx.fillText("36-MONTH COHORT TRAJECTORY ($M) · CYAN=ENDING CASH · EMERALD=NET ARR · INDIGO=CUM. REVENUE", 14, 21);

      let minV = 0;
      let maxV = 4.0;
      for (let i = 0; i < mLen; i += 1) {
        const o = mOff + i * 5;
        minV = Math.min(minV, f32[o + 1]);
        maxV = Math.max(maxV, f32[o + 1], f32[o + 2], f32[o + 3]);
      }
      minV = Math.floor(minV - 0.5);
      maxV = Math.ceil(maxV + 0.8);
      const mapY = (v) => padT + gh - ((v - minV) / Math.max(1, maxV - minV)) * gh;

      // Grid lines + zero cash line
      ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g += 1) {
        const v = minV + ((maxV - minV) * g) / 4;
        const y = mapY(v);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + gw, y);
        ctx.stroke();
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.fillStyle = isLight ? "#64748b" : "#94a3b8";
        ctx.textAlign = "right";
        ctx.fillText(`$${v.toFixed(1)}M`, padL - 6, y + 3);
      }
      ctx.textAlign = "left";

      const y0 = mapY(0);
      ctx.save();
      ctx.strokeStyle = "#f87171";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + gw, y0);
      ctx.stroke();
      ctx.restore();

      const steps = Math.max(1, mLen - 1);
      const plot = (idx, color, lw) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let i = 0; i < mLen; i += 1) {
          const o = mOff + i * 5;
          const x = padL + (i / steps) * gw;
          const y = mapY(f32[o + idx]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      plot(3, isLight ? "#4f46e5" : "#818cf8", 1.8);
      plot(2, isLight ? "#059669" : "#34d399", 2.2);
      plot(1, isLight ? "#0284c7" : "#00e5ff", 2.6);

      ctx.font = "500 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = isLight ? "#64748b" : "#94a3b8";
      ctx.textAlign = "center";
      [1, 6, 12, 15, 18, 24, 30, 36].forEach((mo) => {
        const x = padL + ((mo - 1) / steps) * gw;
        ctx.fillText(`M${mo}`, x, padT + gh + 16);
      });
      ctx.textAlign = "left";

      if (meta && meta.watermark) {
        ctx.font = "600 9.5px 'JetBrains Mono', monospace";
        ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.24)" : "rgba(148, 163, 184, 0.24)";
        ctx.textAlign = "right";
        ctx.fillText(meta.watermark, cw - 12, padT + gh - 6);
        ctx.textAlign = "left";
      }
    };

    repaintPort = paint;
    activeResize = () => { fit(); paint(); };
    window.addEventListener("resize", activeResize, { passive: true });

    // Scenario buttons
    const scBox = document.getElementById("portScenarios");
    const scDesc = document.getElementById("portScDesc");
    if (scBox) {
      clear(scBox);
      (briefing.scenarios || []).forEach((sc, idx) => {
        const b = el("button", idx === 0 ? "ctrl-btn is-active" : "ctrl-btn", sc.name);
        b.type = "button";
        b.onclick = () => {
          activeSc = sc.id;
          wasm.set_scenario(activeSc);
          scBox.querySelectorAll("button").forEach((o) => o.classList.remove("is-active"));
          b.classList.add("is-active");
          if (scDesc) scDesc.textContent = sc.desc || "";
          paint();
        };
        scBox.appendChild(b);
      });
      if (scDesc && briefing.scenarios && briefing.scenarios[0]) {
        scDesc.textContent = briefing.scenarios[0].desc || "";
      }
    }

    const saBtn = document.getElementById("portSeriesABtn");
    if (saBtn) {
      saBtn.textContent = "Series A ($14M @ M15): ON";
      saBtn.classList.add("is-active");
      saBtn.onclick = () => {
        seriesAOn = !seriesAOn;
        wasm.set_series_a(seriesAOn ? 1 : 0);
        saBtn.textContent = seriesAOn ? "Series A ($14M @ M15): ON" : "Series A ($14M @ M15): OFF";
        saBtn.classList.toggle("is-active", seriesAOn);
        paint();
      };
    }

    const upBtn = document.getElementById("portUpsideBtn");
    const upLabel = briefing.upside_label || "14-Vertical Upside";
    if (upBtn) {
      upBtn.textContent = `${upLabel}: OFF`;
      upBtn.classList.remove("is-active");
      upBtn.onclick = () => {
        upsideOn = !upsideOn;
        if (typeof wasm.set_upside === "function") wasm.set_upside(upsideOn ? 1 : 0);
        upBtn.textContent = `${upLabel}: ${upsideOn ? "ON" : "OFF"}`;
        upBtn.classList.toggle("is-active", upsideOn);
        paint();
      };
    }

    const seedSlider = document.getElementById("portSeedSlider");
    const seedVal = document.getElementById("portSeedVal");
    if (seedSlider) {
      seedSlider.value = "3.5";
      if (seedVal) seedVal.textContent = "$3.5M";
      seedSlider.oninput = () => {
        seedM = Number(seedSlider.value);
        if (seedVal) seedVal.textContent = `$${seedM.toFixed(1)}M`;
        wasm.set_seed_m(seedM);
        paint();
      };
    }

    // Wave filter + 10-Vertical Cards
    const grid = document.getElementById("portVerticalGrid");
    const waveBtns = Array.from(document.querySelectorAll("[data-wave-filter]"));
    const renderCards = (waveKey) => {
      if (!grid) return;
      clear(grid);
      (briefing.vertical_cards || []).forEach((c) => {
        if (waveKey !== "all" && c.wave_key !== waveKey) return;
        const card = el("article", "port-vcard");
        const top = el("div");
        const head = el("div", "port-vcard-head");
        head.appendChild(el("span", "code-badge", `${String(c.web_index).padStart(2, "0")} · ${c.sku}`));
        head.appendChild(el("span", "v-sector", c.wave));
        top.appendChild(head);
        top.appendChild(el("h3", "", `${c.name} — ${c.sector}`));
        top.appendChild(el("p", "", c.tagline));
        card.appendChild(top);

        const stats = el("div", "port-vstats");
        stats.appendChild(el("span", "", `${c.lat_p50_us} µs`));
        stats.appendChild(el("span", "", `-${c.power_cut_pct}% W`));
        stats.appendChild(el("span", "", `${c.tco_ratio.toFixed(2)}× TCO`));
        stats.appendChild(el("span", "", `${c.payback_mo.toFixed(1)}m payback`));
        stats.appendChild(el("span", "", `${c.ltv_cac.toFixed(2)}× LTV:CAC`));
        card.appendChild(stats);

        const foot = el("div", "port-vcard-head");
        foot.appendChild(el("span", "tel-sub", `Net ACV $${c.net_acv_usd.toLocaleString("en-US")}/yr`));
        const a = el("a", "btn btn-primary btn-sm", "Open WASM Demo →");
        a.href = `${c.slug}/`;
        foot.appendChild(a);
        card.appendChild(foot);
        grid.appendChild(card);
      });
    };
    waveBtns.forEach((b) => {
      const isAll = (b.getAttribute("data-wave-filter") || "all") === "all";
      b.classList.toggle("is-active", isAll);
      b.setAttribute("aria-pressed", String(isAll));
      b.onclick = () => {
        const wk = b.getAttribute("data-wave-filter") || "all";
        waveBtns.forEach((o) => {
          const on = o === b;
          o.classList.toggle("is-active", on);
          o.setAttribute("aria-pressed", String(on));
        });
        renderCards(wk);
      };
    });
    renderCards("all");

    const legalEl = document.getElementById("portLegalNote");
    if (legalEl) {
      clear(legalEl);
      legalEl.appendChild(el("strong", "", "Diligence Notice: "));
      legalEl.appendChild(document.createTextNode(briefing.legal_note || ""));
    }

    const expBtn = document.getElementById("portExportBtn");
    if (expBtn) {
      expBtn.onclick = () => {
        const f32 = new Float32Array(mem.buffer);
        const lines = [
          `# ${briefing.title}`,
          "",
          `> **WATERMARK:** ${meta.watermark || meta.nda_id}`,
          `> **NDA ID:** ${meta.nda_id} | **Licensee:** ${meta.licensee} | **Expires:** ${meta.expires_at}`,
          `> **Generated:** ${new Date().toISOString()}`,
          "",
          "## Selected 36-Month Stress Scenario",
          `- **Scenario:** ${(briefing.scenarios[activeSc] || {}).name || activeSc}`,
          `- **Seed:** $${seedM.toFixed(1)}M | **Series A ($14M @ M15):** ${seriesAOn && activeSc !== 3 ? "Included" : "Excluded"} | **${upLabel}:** ${upsideOn && activeSc !== 3 ? "ON (14-Vertical)" : "OFF (10-Vertical Base)"}`,
          `- **Y3 Net ARR:** $${f32[sOff + 2].toFixed(2)}M | **36m Recognized Revenue:** $${f32[sOff + 3].toFixed(2)}M`,
          `- **Ending Cash:** $${f32[sOff + 5].toFixed(2)}M | **Min Cash:** $${f32[sOff + 4].toFixed(2)}M | **Runway:** ${f32[sOff + 6].toFixed(1)} mo`,
          "",
          "## Fourteen-Vertical Portfolio Matrix",
          ...(briefing.vertical_cards || []).map((c) => `- **${c.name} (${c.sku}, ${c.wave}):** ${c.lat_p50_us} µs, -${c.power_cut_pct}% power, ${c.tco_ratio.toFixed(2)}x TCO, ${c.payback_mo.toFixed(1)}m payback, ${c.ltv_cac.toFixed(2)}x LTV:CAC`),
          ""
        ];
        const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `alphasort-portfolio-briefing-${meta.nda_id}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
    }

    const prBtn = document.getElementById("portPrintBtn");
    if (prBtn) prBtn.onclick = () => window.print();

    paint();
  };

  const attemptUnlock = async (rawToken, isAuto) => {
    if (!vault) return;
    if (unlockBtn) unlockBtn.disabled = true;
    try {
      const res = await vault.unlockVertical({
        token: rawToken,
        slug: "portfolio",
        basePath: "../",
        authEndpoint: cfg.ndaAuthEndpoint || "",
        onProgress: (m) => setGateStatus(m, false)
      });
      if (gateSection) gateSection.hidden = true;
      if (workbench) workbench.hidden = false;
      if (statusPill) {
        statusPill.textContent = `NDA Verified · ${res.meta.nda_id}`;
        statusPill.className = "v-pill v-pill-unlocked";
      }
      setGateStatus("", false);
      mountPortfolio(res.wasm, res.briefing, res.meta);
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
        setGateStatus("Enter your mutual NDA token to decrypt the executive data room.", true);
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
