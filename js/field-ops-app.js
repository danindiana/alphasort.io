/* alphasort Internal Field Operations & B2B Deal Lifecycle Simulator
 * Strict CSP & OPSEC compliant: zero innerHTML, zero inline styles, zero third-party URLs.
 * Decrypts field-ops.vault strictly in browser RAM for internal-scoped NDA grants only.
 */
(() => {
  "use strict";

  const SLUG = "field-ops";
  const THEME_KEY = "alphasort_theme_v1";
  const $ = (id) => document.getElementById(id);

  const state = {
    data: null,
    meta: null,
    token: "",
    wave: "all",
    corridor: "all",
    search: "",
    motion: "push",
    scenarioKind: "account",
    scenarioId: "",
    activeTab: "simulator",
    layers: { hubs: true, links: true, subs: false, rail: false, zones: false, heat: false, rings: true },
    cam: { lat: 34.7465, lng: -92.2896, zoom: 10.6 },
    dragging: false,
    dragStart: { x: 0, y: 0, lat: 34.7465, lng: -92.2896 },
    hoverHit: null,
    hitTargets: [],
    liveConnected: false,
    liveByAccount: new Map(),
  };

  const clearEl = (el) => {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  };

  const makeEl = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const fmtUsd = (n) => `$${Math.round(Number(n) || 0).toLocaleString("en-US")}`;
  const fmtShort = (n) => {
    const v = Number(n) || 0;
    if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
    if (v >= 1e3) return `$${Math.round(v / 1e3)}K`;
    return `$${Math.round(v)}`;
  };

  const applyTheme = (theme) => {
    const t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    const btn = $("themeToggleBtn");
    if (btn) {
      btn.setAttribute("aria-pressed", String(t === "light"));
      btn.setAttribute("aria-label", t === "light" ? "Switch to dark mode" : "Switch to light mode");
    }
    if (state.data) drawMap();
  };

  try { applyTheme(window.localStorage.getItem(THEME_KEY) || "dark"); } catch (_e) { applyTheme("dark"); }
  if ($("themeToggleBtn")) {
    $("themeToggleBtn").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      try { window.localStorage.setItem(THEME_KEY, next); } catch (_e) {}
      applyTheme(next);
    });
  }

  /* ── Canvas GIS Map Projection & Renderer (Zero External Tiles) ───────── */
  const project = (lat, lng, w, h) => {
    const scale = Math.pow(2, state.cam.zoom) * 28;
    const cosLat = Math.cos((state.cam.lat * Math.PI) / 180);
    const x = w / 2 + (lng - state.cam.lng) * scale * cosLat;
    const y = h / 2 - (lat - state.cam.lat) * scale;
    return [x, y];
  };

  const filteredAccounts = () => {
    if (!state.data) return [];
    const q = state.search.trim().toLowerCase();
    return (state.data.accounts || []).filter((a) => {
      if (state.wave !== "all" && a.wave_code !== state.wave) return false;
      if (state.corridor !== "all" && (a.corridor || "central_ar") !== state.corridor) return false;
      if (!q) return true;
      const hay = [
        a.id, a.name, a.sector, a.sub_area, a.primary_sku,
        (a.secondary_skus || []).join(" "),
        (a.verified_incumbent_stack || []).join(" "),
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
  };

  const drawMap = () => {
    const canvas = $("foMapCanvas");
    const wrap = $("foCanvasWrap");
    if (!canvas || !wrap || !state.data) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, wrap.clientWidth);
    const h = Math.max(320, wrap.clientHeight);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    ctx.fillStyle = isLight ? "#eef2f7" : "#070b14";
    ctx.fillRect(0, 0, w, h);

    // Subtle lat/lng grid
    ctx.strokeStyle = isLight ? "rgba(15,23,42,0.06)" : "rgba(148,163,184,0.08)";
    ctx.lineWidth = 1;
    const step = state.cam.zoom >= 11 ? 0.1 : state.cam.zoom >= 9 ? 0.25 : 0.5;
    const lat0 = Math.floor((state.cam.lat - 3) / step) * step;
    const lng0 = Math.floor((state.cam.lng - 4) / step) * step;
    for (let la = lat0; la <= state.cam.lat + 3; la += step) {
      const [, py] = project(la, state.cam.lng, w, h);
      if (py >= 0 && py <= h) { ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke(); }
    }
    for (let lo = lng0; lo <= state.cam.lng + 4; lo += step) {
      const [px] = project(state.cam.lat, lo, w, h);
      if (px >= 0 && px <= w) { ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke(); }
    }

    const bm = state.data.basemap || {};
    // State boundary
    if (Array.isArray(bm.state_outline) && bm.state_outline.length > 2) {
      ctx.beginPath();
      bm.state_outline.forEach(([lo, la], i) => {
        const [x, y] = project(la, lo, w, h);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = isLight ? "rgba(255,255,255,0.65)" : "rgba(15,23,42,0.52)";
      ctx.fill();
      ctx.strokeStyle = isLight ? "rgba(15,23,42,0.22)" : "rgba(148,163,184,0.32)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Rivers
    (bm.rivers || []).forEach((rv) => {
      ctx.beginPath();
      (rv.pts || []).forEach(([lo, la], i) => {
        const [x, y] = project(la, lo, w, h);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = isLight ? "rgba(2,132,199,0.28)" : "rgba(56,189,248,0.28)";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    });

    // Interstates
    (bm.interstates || []).forEach((rd) => {
      ctx.beginPath();
      (rd.pts || []).forEach(([lo, la], i) => {
        const [x, y] = project(la, lo, w, h);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = isLight ? "rgba(100,116,139,0.35)" : "rgba(148,163,184,0.28)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    const ov = state.data.gis_overlays || {};
    // Utility / Rebate Zones
    if (state.layers.zones) {
      (ov.utility_zones || []).forEach((z) => {
        ctx.beginPath();
        (z.ring || []).forEach(([lo, la], i) => {
          const [x, y] = project(la, lo, w, h);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = "rgba(0,229,255,0.09)";
        ctx.fill();
        ctx.strokeStyle = z.color || "#00e5ff";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      });
    }

    // Rail & Industrial Parks
    if (state.layers.rail) {
      (ov.rail_port || []).forEach((f) => {
        ctx.beginPath();
        (f.pts || []).forEach(([lo, la], i) => {
          const [x, y] = project(la, lo, w, h);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        if (f.kind === "park") {
          ctx.closePath();
          ctx.fillStyle = "rgba(16,185,129,0.16)";
          ctx.fill();
          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.strokeStyle = "rgba(251,146,60,0.65)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      });
    }

    // Distance rings from Metro Center
    if (state.layers.rings && state.data.metro_center) {
      const mc = state.data.metro_center;
      const [cx, cy] = project(mc.lat, mc.lng, w, h);
      const pxPerDegLat = Math.pow(2, state.cam.zoom) * 28;
      [
        { mi: 1, col: "rgba(16,185,129,0.45)" },
        { mi: 10, col: "rgba(0,229,255,0.35)" },
        { mi: 30, col: "rgba(245,158,11,0.3)" },
      ].forEach((r) => {
        const rad = (r.mi / 69.0) * pxPerDegLat;
        if (rad < 6 || rad > 1800) return;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = r.col;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      });
    }

    // Substations
    if (state.layers.subs) {
      (ov.substations || []).forEach((s) => {
        const [x, y] = project(s.lat, s.lng, w, h);
        if (x < -10 || x > w + 10 || y < -10 || y > h + 10) return;
        ctx.beginPath();
        ctx.arc(x, y, s.power === "plant" ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = s.power === "plant" ? "#ef4444" : "#facc15";
        ctx.fill();
      });
    }

    const accs = filteredAccounts();
    const accMap = new Map((state.data.accounts || []).map((a) => [a.id, a]));
    const hubMap = new Map((state.data.ecosystem_hubs || []).map((hb) => [hb.id, hb]));

    // ACV Heat Halos
    if (state.layers.heat) {
      accs.forEach((a) => {
        const [x, y] = project(a.lat, a.lng, w, h);
        const rad = 14 + Math.min(36, (Number(a.yr3_expansion_pot_usd) || 0) / 30000);
        const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
        g.addColorStop(0, a.wave_code === "wave0" ? "rgba(16,185,129,0.34)" : a.wave_code === "wave1" ? "rgba(0,229,255,0.3)" : "rgba(245,158,11,0.3)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Warm Intro Web
    if (state.layers.links) {
      (state.data.channel_links || []).forEach((lk) => {
        const src = lk.from_type === "hub" ? hubMap.get(lk.from_id) : accMap.get(lk.from_id);
        const dst = accMap.get(lk.to_id);
        if (!src || !dst) return;
        const isHi = state.scenarioKind === "account" && (lk.to_id === state.scenarioId || lk.from_id === state.scenarioId);
        const [x1, y1] = project(src.lat, src.lng, w, h);
        const [x2, y2] = project(dst.lat, dst.lng, w, h);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = isHi ? "#fbbf24" : isLight ? "rgba(139,92,246,0.22)" : "rgba(168,85,247,0.28)";
        ctx.lineWidth = isHi ? 2.4 : 1;
        ctx.stroke();
      });
    }

    // City labels
    ctx.font = "600 10px ui-monospace, monospace";
    ctx.fillStyle = isLight ? "rgba(15,23,42,0.55)" : "rgba(203,213,225,0.55)";
    (bm.cities || []).forEach((c) => {
      const [x, y] = project(c.lat, c.lng, w, h);
      if (x >= 10 && x <= w - 40 && y >= 14 && y <= h - 10) {
        ctx.fillText(c.name, x + 7, y + 3);
      }
    });

    state.hitTargets = [];

    // Hubs
    if (state.layers.hubs) {
      (state.data.ecosystem_hubs || []).forEach((hb) => {
        const [x, y] = project(hb.lat, hb.lng, w, h);
        if (x < -16 || x > w + 16 || y < -16 || y > h + 16) return;
        ctx.fillStyle = "#a855f7";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.fillRect(x - 6, y - 6, 12, 12);
        ctx.strokeRect(x - 6, y - 6, 12, 12);
        state.hitTargets.push({ kind: "hub", id: hb.id, name: hb.name, sub: hb.role, x, y, r: 9 });
      });
    }

    // Business Pins
    accs.forEach((a) => {
      const [x, y] = project(a.lat, a.lng, w, h);
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) return;
      const isSel = state.scenarioKind === "account" && state.scenarioId === a.id;
      const col = a.wave_code === "wave0" ? "#10b981" : a.wave_code === "wave1" ? "#00e5ff" : "#f59e0b";
      const r = isSel ? 9.5 : 7;
      if (isSel) {
        ctx.beginPath();
        ctx.arc(x, y, 15, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(167,139,250,0.32)";
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = isSel ? "#ffffff" : "#061018";
      ctx.lineWidth = isSel ? 2.4 : 1.5;
      ctx.stroke();

      if (state.cam.zoom >= 10.2 || isSel) {
        ctx.font = "700 9.5px ui-monospace, monospace";
        ctx.fillStyle = isLight ? "#0f172a" : "#f8fafc";
        ctx.fillText(a.id, x + r + 4, y + 3);
      }
      state.hitTargets.push({
        kind: "account",
        id: a.id,
        name: `${a.id} · ${a.name}`,
        sub: `${a.primary_sku} · ${fmtShort(a.target_yr1_acv_usd)}/yr · PMF ${Number(a.pmf_score).toFixed(1)}`,
        x,
        y,
        r: r + 5,
      });
    });
  };

  /* ── Account Directory ─────────────────────────────────────────────────── */
  const renderDirectory = () => {
    const list = $("foAccList");
    const kpi = $("foKpiRow");
    if (!list || !kpi || !state.data) return;
    const accs = filteredAccounts();
    $("foAccCount").textContent = String(accs.length);

    const yr1 = accs.reduce((s, a) => s + (Number(a.target_yr1_acv_usd) || 0), 0);
    const yr3 = accs.reduce((s, a) => s + (Number(a.yr3_expansion_pot_usd) || 0), 0);
    const liveInMotion = accs.filter((a) => {
      const ov = state.liveByAccount.get(a.id);
      const st = (ov && ov.crm_status) || a.crm_status || "Target";
      return st !== "Target" && st !== "Deferred";
    }).length;

    clearEl(kpi);
    [
      [fmtShort(yr1), "Yr-1 ACV"],
      [fmtShort(yr3), "Yr-3 Pool"],
      [String(liveInMotion), "In Motion"],
    ].forEach(([v, l]) => {
      const box = makeEl("div", "fo-kpi");
      box.appendChild(makeEl("strong", "", v));
      box.appendChild(makeEl("span", "", l));
      kpi.appendChild(box);
    });

    clearEl(list);
    accs.forEach((a) => {
      const btn = makeEl("button", `fo-acc-card${state.scenarioKind === "account" && state.scenarioId === a.id ? " is-selected" : ""}`);
      btn.type = "button";
      const top = makeEl("div", "fo-acc-top");
      const wCls = a.wave_code === "wave0" ? "w0" : a.wave_code === "wave1" ? "w1" : "w2";
      top.appendChild(makeEl("span", `fo-wave-tag ${wCls}`, `${a.id} · PMF ${Number(a.pmf_score).toFixed(1)}`));
      const ov = state.liveByAccount.get(a.id);
      const stageTxt = (ov && ov.crm_status) || a.crm_status || "Target";
      top.appendChild(makeEl("span", "", `${fmtShort(a.target_yr1_acv_usd)}/yr · ${stageTxt}`));
      btn.appendChild(top);
      btn.appendChild(makeEl("div", "fo-acc-name", a.name));
      btn.appendChild(makeEl("div", "fo-acc-meta", `${a.primary_sku} · ${a.sub_area}`));
      btn.addEventListener("click", () => {
        selectScenario("account", a.id, true);
      });
      list.appendChild(btn);
    });
  };

  /* ── Scenario Dropdown & Push/Pull Walkthrough Renderer ────────────────── */
  const populateScenarioDropdown = () => {
    const sel = $("foScenarioSelect");
    if (!sel || !state.data) return;
    clearEl(sel);

    const gAcc = document.createElement("optgroup");
    gAcc.label = `By Territory Account (${(state.data.accounts || []).length})`;
    (state.data.accounts || []).forEach((a) => {
      gAcc.appendChild(new Option(`${a.id} · ${a.name} (${a.primary_sku})`, `account:${a.id}`));
    });
    sel.appendChild(gAcc);

    const gVert = document.createElement("optgroup");
    const prods = Object.values(state.data.products || {}).sort((a, b) => a.sku.localeCompare(b.sku));
    gVert.label = `By Product Vertical (${prods.length})`;
    prods.forEach((p) => {
      gVert.appendChild(new Option(`${p.sku} · ${p.name}`, `vertical:${p.slug}`));
    });
    sel.appendChild(gVert);

    sel.value = `${state.scenarioKind}:${state.scenarioId}`;
  };

  const getCurrentScenario = () => {
    if (!state.data) return null;
    if (state.scenarioKind === "vertical") {
      const mMap = (state.data.vertical_scenarios || {})[state.scenarioId];
      return mMap ? (mMap[state.motion] || mMap.push) : null;
    }
    const aMap = (state.data.account_scenarios || {})[state.scenarioId];
    return aMap ? (aMap[state.motion] || aMap.push) : null;
  };

  const loadChecks = (k) => {
    try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (_e) { return {}; }
  };
  const saveChecks = (k, obj) => {
    try { localStorage.setItem(k, JSON.stringify(obj)); } catch (_e) {}
  };

  const renderScenarioTab = (body) => {
    const sc = getCurrentScenario();
    if (!sc) {
      body.appendChild(makeEl("div", "fo-card", "Select an account or vertical to inspect its 8-stage B2B walkthrough."));
      return;
    }
    const storeKey = `as_fo_chk_v1_${sc.kind}_${sc.target_id}`;
    const checks = loadChecks(storeKey);
    const econ = sc.economics || {};
    const hw = sc.hardware_path || {};

    body.appendChild(makeEl("div", "fo-sim-banner", `SIMULATION · ${sc.simulation_badge}`));

    const head = makeEl("div", "fo-card");
    head.appendChild(makeEl("h3", "", sc.title));
    head.appendChild(makeEl("div", "fo-card-sub", sc.subtitle));

    const eg = makeEl("div", "fo-econ-grid");
    [
      [fmtUsd(econ.entry_pilot_usd), "90-Day Pilot (100% Credit)"],
      [`${fmtUsd(econ.target_yr1_acv_usd)}/yr`, "Target Year-1 ACV"],
      [fmtUsd(econ.turnkey_hw_usd), `Turnkey HW (${fmtUsd(econ.est_entergy_rebate_usd)} rebate)`],
      [fmtUsd(econ.yr3_expansion_pot_usd), `Yr-3 Pool · ${econ.sales_cycle_days}d`],
    ].forEach(([v, l]) => {
      const m = makeEl("div", "fo-metric");
      m.appendChild(makeEl("strong", "", v));
      m.appendChild(makeEl("span", "", l));
      eg.appendChild(m);
    });
    head.appendChild(eg);

    head.appendChild(
      makeEl(
        "div",
        "fo-card-sub",
        `HW Path: ${hw.entry_tier} → ${hw.recommended_tier} (${hw.recommended_throughput}, ~${hw.recommended_latency_us} us, ${hw.recommended_watts} W, ${hw.recommended_acoustics_dba} dBA) → ${hw.scale_tier}`
      )
    );
    head.appendChild(makeEl("div", "fo-callout-posture", `${sc.motion.short_label} Posture: ${sc.motion.operator_posture}`));
    head.appendChild(makeEl("div", "fo-callout-safety", `Strict Safety Boundary: ${sc.safety_boundary}`));
    body.appendChild(head);

    // Cashflow table
    const cfDet = makeEl("details", "fo-stage");
    cfDet.open = true;
    const cfSum = makeEl("summary");
    const cfL = makeEl("span", "fo-stage-left");
    cfL.appendChild(makeEl("span", "fo-stage-badge", "$"));
    cfL.appendChild(makeEl("span", "", "Simulated Milestone Cash-Flow Schedule"));
    cfSum.appendChild(cfL);
    cfSum.appendChild(makeEl("span", "fo-stage-win", "M1 → M5"));
    cfDet.appendChild(cfSum);
    const cfBody = makeEl("div", "fo-stage-body");
    const tbl = makeEl("table", "fo-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    ["Milestone & Trigger", "Window", "Simulated $"].forEach((h) => hr.appendChild(makeEl("th", "", h)));
    thead.appendChild(hr);
    tbl.appendChild(thead);
    const tb = document.createElement("tbody");
    (econ.cashflow_schedule || []).forEach((r) => {
      const tr = document.createElement("tr");
      const td1 = document.createElement("td");
      td1.appendChild(makeEl("strong", "", r.milestone));
      td1.appendChild(document.createElement("br"));
      td1.appendChild(makeEl("span", "fo-card-sub", r.event));
      tr.appendChild(td1);
      tr.appendChild(makeEl("td", "", r.timing));
      tr.appendChild(makeEl("td", "num", fmtUsd(r.cash_in_usd)));
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    cfBody.appendChild(tbl);
    cfDet.appendChild(cfBody);
    body.appendChild(cfDet);

    // 8 Lifecycle stages
    (sc.stages || []).forEach((st) => {
      const det = makeEl("details", "fo-stage");
      if (st.stage === 1) det.open = true;
      const sum = makeEl("summary");
      const left = makeEl("span", "fo-stage-left");
      left.appendChild(makeEl("span", "fo-stage-badge", `S${st.stage}`));
      left.appendChild(makeEl("span", "", st.title));
      sum.appendChild(left);
      sum.appendChild(makeEl("span", "fo-stage-win", st.window));
      det.appendChild(sum);

      const sb = makeEl("div", "fo-stage-body");
      sb.appendChild(makeEl("div", "fo-card-sub", `Owner: ${st.owner}`));
      sb.appendChild(makeEl("div", "", st.goal));

      sb.appendChild(makeEl("div", "fo-subhead", "Operator Runbook & Field Checklist"));
      const ul = makeEl("ul", "fo-check-list");
      (st.operator_actions || []).forEach((act, idx) => {
        const k = `s${st.stage}_a${idx}`;
        const li = document.createElement("li");
        const lbl = makeEl("label", `fo-check-label${checks[k] ? " is-checked" : ""}`);
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = Boolean(checks[k]);
        cb.addEventListener("change", () => {
          checks[k] = cb.checked;
          saveChecks(storeKey, checks);
          lbl.classList.toggle("is-checked", cb.checked);
        });
        lbl.appendChild(cb);
        lbl.appendChild(makeEl("span", "", act));
        li.appendChild(lbl);
        ul.appendChild(li);
      });
      sb.appendChild(ul);

      sb.appendChild(makeEl("div", "fo-subhead", "Deliverables & Artifacts"));
      const dl = makeEl("ul", "fo-list");
      (st.deliverables || []).forEach((d) => dl.appendChild(makeEl("li", "", d)));
      sb.appendChild(dl);

      sb.appendChild(makeEl("div", "fo-gate-box", `Exit Gate: ${st.exit_gate}`));
      sb.appendChild(makeEl("div", "fo-trigger-box", `Trigger: ${st.commercial_trigger}`));
      det.appendChild(sb);
      body.appendChild(det);
    });

    // Exhibit A & Buyer Committee
    const exDet = makeEl("details", "fo-stage");
    const exSum = makeEl("summary");
    const exL = makeEl("span", "fo-stage-left");
    exL.appendChild(makeEl("span", "fo-stage-badge", "OK"));
    exL.appendChild(makeEl("span", "", "Exhibit A: Burn-In Acceptance Gates & Buyer Committee"));
    exSum.appendChild(exL);
    exSum.appendChild(makeEl("span", "fo-stage-win", `${(sc.acceptance_criteria || []).length} gates`));
    exDet.appendChild(exSum);
    const exB = makeEl("div", "fo-stage-body");
    exB.appendChild(makeEl("div", "fo-subhead", "Buyer Committee"));
    const bul = makeEl("ul", "fo-list");
    (sc.buyer_committee || []).forEach((b) => bul.appendChild(makeEl("li", "", b)));
    exB.appendChild(bul);
    exB.appendChild(makeEl("div", "fo-subhead", "Quantitative Burn-In Go/No-Go Gates"));
    const aul = makeEl("ul", "fo-list");
    (sc.acceptance_criteria || []).forEach((ac) => aul.appendChild(makeEl("li", "", ac)));
    exB.appendChild(aul);
    exDet.appendChild(exB);
    body.appendChild(exDet);

    // Objections
    const obDet = makeEl("details", "fo-stage");
    const obSum = makeEl("summary");
    const obL = makeEl("span", "fo-stage-left");
    obL.appendChild(makeEl("span", "fo-stage-badge", "QA"));
    obL.appendChild(makeEl("span", "", "Common Objections & Operator Rebuttals"));
    obSum.appendChild(obL);
    obSum.appendChild(makeEl("span", "fo-stage-win", `${(sc.objections || []).length} plays`));
    obDet.appendChild(obSum);
    const obB = makeEl("div", "fo-stage-body");
    (sc.objections || []).forEach((o) => {
      const box = makeEl("div", "fo-obj-box");
      box.appendChild(makeEl("div", "fo-obj-q", `"${o.objection}"`));
      box.appendChild(makeEl("div", "", o.rebuttal));
      obB.appendChild(box);
    });
    obDet.appendChild(obB);
    body.appendChild(obDet);
  };

  const renderDossierAndCrmTab = (body) => {
    const acc = state.scenarioKind === "account"
      ? (state.data.accounts || []).find((x) => x.id === state.scenarioId)
      : (state.data.accounts || [])[0];
    if (!acc) return;

    const live = state.liveByAccount.get(acc.id) || {};
    const curStatus = live.crm_status || acc.crm_status || "Target";
    const curOwner = live.crm_owner !== undefined ? live.crm_owner : (acc.crm_owner || "");
    const curNext = live.crm_next_action !== undefined ? live.crm_next_action : (acc.crm_next_action || "");
    const curNotes = live.crm_notes || [];

    const c1 = makeEl("div", "fo-card");
    c1.appendChild(makeEl("h3", "", `${acc.id} · ${acc.name}`));
    c1.appendChild(makeEl("div", "fo-card-sub", `${acc.address} · ${acc.sector}`));
    c1.appendChild(makeEl("div", "fo-subhead", "Incumbent Stack"));
    const tags = makeEl("div", "fo-tag-row");
    (acc.verified_incumbent_stack || []).forEach((s) => tags.appendChild(makeEl("span", "fo-tag", s)));
    c1.appendChild(tags);
    c1.appendChild(makeEl("div", "fo-subhead", "Verified Pain Points"));
    c1.appendChild(makeEl("div", "fo-card-sub", acc.key_incumbent_pain_points || ""));
    c1.appendChild(makeEl("div", "fo-subhead", "Warm Entrypoint"));
    c1.appendChild(makeEl("div", "fo-card-sub", acc.organic_warm_entrypoint || ""));
    body.appendChild(c1);

    const c2 = makeEl("div", "fo-card");
    c2.appendChild(makeEl("h3", "", state.liveConnected ? "Remote Live CRM (Connected)" : "Remote Live CRM (Click 'Sync Live CRM' to Connect)"));
    const form = makeEl("form", "fo-crm-form");
    const stLbl = makeEl("label", "", "Pipeline Stage");
    const stSel = document.createElement("select");
    ["Target", "Warm Intro Requested", "Coffee / Demo Scheduled", "Offline Trace Audit", "Shadow Pilot Active", "Closed Won", "Deferred"].forEach((s) => {
      const opt = new Option(s, s);
      if (s === curStatus) opt.selected = true;
      stSel.add(opt);
    });
    stLbl.appendChild(stSel);
    form.appendChild(stLbl);

    const owLbl = makeEl("label", "", "Owner");
    const owInp = document.createElement("input");
    owInp.value = curOwner;
    owInp.placeholder = "BD Lead";
    owLbl.appendChild(owInp);
    form.appendChild(owLbl);

    const nxLbl = makeEl("label", "", "Next Action");
    const nxInp = document.createElement("input");
    nxInp.value = curNext;
    nxInp.placeholder = "Schedule 20-min shadow diagnostic";
    nxLbl.appendChild(nxInp);
    form.appendChild(nxLbl);

    const ntLbl = makeEl("label", "", "Append Field Note");
    const ntInp = document.createElement("textarea");
    ntInp.rows = 2;
    ntInp.placeholder = "Log call outcome, warm intro contact...";
    ntLbl.appendChild(ntInp);
    form.appendChild(ntLbl);

    const saveBtn = makeEl("button", "wiki-btn wiki-btn-primary wiki-btn-sm", "Save Live CRM Update");
    saveBtn.type = "submit";
    form.appendChild(saveBtn);

    const statusMsg = makeEl("div", "fo-card-sub", "");
    form.appendChild(statusMsg);

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!state.data.remote_live_base || !state.token) {
        statusMsg.textContent = "Remote live bridge unavailable.";
        return;
      }
      saveBtn.disabled = true;
      statusMsg.textContent = "Pushing authenticated CRM update...";
      try {
        const res = await fetch(`${state.data.remote_live_base}/api/account/${encodeURIComponent(acc.id)}/state`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${state.token}`,
          },
          body: JSON.stringify({
            status: stSel.value,
            owner: owInp.value,
            next_action: nxInp.value,
            add_note: ntInp.value,
            author: owInp.value || (state.meta && state.meta.nda_id) || "Remote Operator",
          }),
        });
        const j = await res.json();
        if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
        state.liveConnected = true;
        state.liveByAccount.set(acc.id, {
          crm_status: j.state.status,
          crm_owner: j.state.owner,
          crm_next_action: j.state.next_action,
          crm_notes: j.state.notes || [],
        });
        ntInp.value = "";
        statusMsg.textContent = "Saved to live server!";
        renderDirectory();
        renderRightPanel();
      } catch (err) {
        statusMsg.textContent = `Remote save failed: ${err.message}`;
      } finally {
        saveBtn.disabled = false;
      }
    });
    c2.appendChild(form);

    if (curNotes.length) {
      c2.appendChild(makeEl("div", "fo-subhead", "Recent Live Field Notes"));
      curNotes.slice(0, 6).forEach((n) => {
        const nb = makeEl("div", "fo-obj-box");
        nb.appendChild(makeEl("div", "fo-card-sub", `${n.ts} · ${n.author}`));
        nb.appendChild(makeEl("div", "", n.text));
        c2.appendChild(nb);
      });
    }
    body.appendChild(c2);
  };

  const renderRfpsTab = (body) => {
    (state.data.funding_rfp_radar || []).forEach((r) => {
      const c = makeEl("div", "fo-card");
      c.appendChild(makeEl("h3", "", `${r.id} · ${r.name}`));
      c.appendChild(makeEl("div", "fo-card-sub", `${r.amount_display} · ${r.deadline_or_cadence || ""}`));
      c.appendChild(makeEl("div", "", r.summary || r.description || ""));
      body.appendChild(c);
    });
  };

  const renderRightPanel = () => {
    const body = $("foSimBody");
    if (!body || !state.data) return;
    clearEl(body);
    document.querySelectorAll("[data-fo-tab]").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-fo-tab") === state.activeTab);
    });
    if (state.activeTab === "simulator") renderScenarioTab(body);
    else if (state.activeTab === "dossier") renderDossierAndCrmTab(body);
    else renderRfpsTab(body);
  };

  const selectScenario = (kind, id, panTo) => {
    state.scenarioKind = kind;
    state.scenarioId = id;
    const sel = $("foScenarioSelect");
    if (sel) sel.value = `${kind}:${id}`;
    if (kind === "account" && panTo && state.data) {
      const acc = (state.data.accounts || []).find((x) => x.id === id);
      if (acc) {
        state.cam.lat = acc.lat;
        state.cam.lng = acc.lng;
        state.cam.zoom = Math.max(state.cam.zoom, 11.4);
      }
    }
    renderDirectory();
    renderRightPanel();
    drawMap();
  };

  const exportPlaybookMd = () => {
    const sc = getCurrentScenario();
    if (!sc) return;
    const econ = sc.economics || {};
    const lines = [
      `# ${sc.title}`,
      "",
      `> ${sc.simulation_badge}`,
      `> Motion: ${sc.motion.label}`,
      "",
      `- Entry Pilot: ${fmtUsd(econ.entry_pilot_usd)} (100% credit) · Year-1 ACV: ${fmtUsd(econ.target_yr1_acv_usd)}/yr · Yr-3 Pool: ${fmtUsd(econ.yr3_expansion_pot_usd)}`,
      `- Safety Boundary: ${sc.safety_boundary}`,
      "",
    ];
    (sc.stages || []).forEach((st) => {
      lines.push(`## Stage ${st.stage} · ${st.title} (${st.window})`);
      lines.push(`Owner: ${st.owner} — ${st.goal}`);
      (st.operator_actions || []).forEach((a) => lines.push(`- [ ] ${a}`));
      lines.push(`Exit Gate: ${st.exit_gate}`);
      lines.push(`Commercial Trigger: ${st.commercial_trigger}`);
      lines.push("");
    });
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `alphasort_b2b_scenario_${sc.target_id.toLowerCase()}_${sc.motion.id}.md`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 250);
  };

  /* ── Authenticated Live Remote CRM Sync (Part 3 Bridge) ───────────────── */
  const syncLiveRemoteCrm = async () => {
    const stEl = $("foLiveStatus");
    if (!state.data || !state.data.remote_live_base || !state.token) return;
    stEl.className = "fo-live-status";
    stEl.textContent = "Connecting to authenticated live CRM server...";
    try {
      const res = await fetch(`${state.data.remote_live_base}/api/data`, {
        headers: { Authorization: `Bearer ${state.token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const live = await res.json();
      state.liveByAccount.clear();
      (live.accounts || []).forEach((a) => {
        state.liveByAccount.set(a.id, {
          crm_status: a.crm_status,
          crm_owner: a.crm_owner,
          crm_next_action: a.crm_next_action,
          crm_notes: a.crm_notes || [],
        });
      });
      state.liveConnected = true;
      stEl.className = "fo-live-status is-live";
      stEl.textContent = `Live Remote CRM synced (state v${live.state_version || 0} · ${(live.accounts || []).length} accounts · ${(live.custom_pins || []).length} custom pins)`;
      renderDirectory();
      renderRightPanel();
    } catch (err) {
      stEl.className = "fo-live-status";
      stEl.textContent = `Offline encrypted snapshot active (remote CRM bridge unreachable: ${err.message})`;
    }
  };

  /* ── Lock / Unlock Lifecycle ──────────────────────────────────────────── */
  const setStatus = (msg, isErr) => {
    const el = $("ndaGateStatus");
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg || "";
    el.className = `wiki-gate-status${isErr ? " is-error" : ""}`;
  };

  const lockVault = () => {
    state.data = null;
    state.meta = null;
    state.token = "";
    state.liveConnected = false;
    state.liveByAccount.clear();
    if (window.ALPHASORT_VAULT && window.ALPHASORT_VAULT.clearSessionToken) {
      window.ALPHASORT_VAULT.clearSessionToken();
    }
    clearEl($("foAccList"));
    clearEl($("foSimBody"));
    clearEl($("foSessionInline"));
    $("foWorkspace").hidden = true;
    $("foSubbar").hidden = true;
    $("ndaGateSection").hidden = false;
    $("ndaStatusPill").textContent = "Internal NDA Required";
    $("ndaTokenInput").value = "";
    setStatus("Vault locked and decrypted data wiped from browser RAM.", false);
  };

  const mountUnlocked = (meta, briefing, token) => {
    state.meta = meta;
    state.data = briefing;
    state.token = token;
    state.scenarioKind = "account";
    state.scenarioId = (briefing.accounts && briefing.accounts[0] && briefing.accounts[0].id) || "";

    $("ndaGateSection").hidden = true;
    $("foSubbar").hidden = false;
    $("foWorkspace").hidden = false;
    $("ndaStatusPill").textContent = `Unlocked · ${meta.nda_id}`;
    $("foWatermark").textContent = meta.watermark || `INTERNAL · ${meta.nda_id}`;

    const sess = $("foSessionInline");
    clearEl(sess);
    const lockBtn = makeEl("button", "wiki-btn wiki-btn-secondary wiki-btn-sm", "Lock Vault");
    lockBtn.type = "button";
    lockBtn.addEventListener("click", lockVault);
    sess.appendChild(lockBtn);

    const remLink = $("foOpenRemoteMapLink");
    if (remLink && briefing.remote_live_base) {
      remLink.href = briefing.remote_live_base;
      remLink.hidden = false;
    }

    populateScenarioDropdown();
    renderDirectory();
    renderRightPanel();
    drawMap();
    $("foLiveStatus").textContent = "Encrypted offline snapshot active · Click 'Sync Live CRM' for real-time remote read/write sync.";
  };

  const attemptUnlock = async (rawToken, isAuto) => {
    if (!window.ALPHASORT_VAULT) return;
    const btn = $("ndaUnlockBtn");
    if (btn) btn.disabled = true;
    setStatus("Deriving PBKDF2-SHA256 key and decrypting internal field-ops vault...", false);
    try {
      const res = await window.ALPHASORT_VAULT.unlockVertical({
        token: rawToken,
        slug: SLUG,
        basePath: "../",
        onProgress: (m) => { if (!isAuto) setStatus(m, false); },
      });
      const canonicalTok = window.ALPHASORT_VAULT.loadSessionToken() || rawToken;
      setStatus("", false);
      mountUnlocked(res.meta, res.briefing, canonicalTok);
    } catch (err) {
      if (!isAuto) {
        setStatus(err && err.message ? err.message : "Unauthorized: internal field-ops scope required.", true);
      } else {
        setStatus("", false);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  /* ── Wire Event Listeners ─────────────────────────────────────────────── */
  $("ndaTokenForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    attemptUnlock($("ndaTokenInput").value, false);
  });

  $("tokenVisBtn").addEventListener("click", () => {
    const inp = $("ndaTokenInput");
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    $("tokenVisBtn").textContent = show ? "Hide" : "Show";
    $("tokenVisBtn").setAttribute("aria-pressed", String(show));
  });

  $("foSearchInput").addEventListener("input", (ev) => {
    state.search = ev.target.value || "";
    renderDirectory();
    drawMap();
  });
  $("foWaveSel").addEventListener("change", (ev) => {
    state.wave = ev.target.value;
    renderDirectory();
    drawMap();
  });
  $("foCorridorSel").addEventListener("change", (ev) => {
    state.corridor = ev.target.value;
    renderDirectory();
    drawMap();
  });

  $("foScenarioSelect").addEventListener("change", (ev) => {
    const val = ev.target.value || "";
    const parts = val.split(":");
    if (parts.length === 2) selectScenario(parts[0], parts[1], true);
  });

  document.querySelectorAll("[data-fo-motion]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.motion = btn.getAttribute("data-fo-motion") || "push";
      document.querySelectorAll("[data-fo-motion]").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderRightPanel();
    });
  });

  document.querySelectorAll("[data-fo-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.getAttribute("data-fo-tab") || "simulator";
      renderRightPanel();
    });
  });

  $("foExpandAllBtn").addEventListener("click", () => {
    document.querySelectorAll("#foSimBody details.fo-stage").forEach((d) => { d.open = true; });
  });
  $("foCollapseAllBtn").addEventListener("click", () => {
    document.querySelectorAll("#foSimBody details.fo-stage").forEach((d) => { d.open = false; });
  });
  $("foExportMdBtn").addEventListener("click", exportPlaybookMd);
  $("foLiveSyncBtn").addEventListener("click", syncLiveRemoteCrm);
  $("foPrintBtn").addEventListener("click", () => window.print());

  document.querySelectorAll("[data-fo-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.getAttribute("data-fo-preset");
      document.querySelectorAll("[data-fo-preset]").forEach((b) => b.classList.toggle("is-active", b === btn));
      if (p === "downtown") state.cam = { lat: 34.7475, lng: -92.2735, zoom: 13.4 };
      else if (p === "nwa") state.cam = { lat: 36.22, lng: -94.17, zoom: 10.2 };
      else if (p === "east") state.cam = { lat: 35.30, lng: -90.30, zoom: 9.2 };
      else if (p === "south") state.cam = { lat: 33.44, lng: -92.78, zoom: 9.2 };
      else if (p === "austin") state.cam = { lat: 30.29, lng: -97.72, zoom: 10.6 };
      else if (p === "dfw") state.cam = { lat: 32.88, lng: -97.02, zoom: 9.8 };
      else if (p === "state") state.cam = { lat: 33.05, lng: -94.85, zoom: 6.4 };
      else state.cam = { lat: 34.7465, lng: -92.2896, zoom: 10.6 };
      drawMap();
    });
  });

  document.querySelectorAll("[data-fo-layer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-fo-layer");
      state.layers[k] = !state.layers[k];
      btn.classList.toggle("is-active", state.layers[k]);
      drawMap();
    });
  });

  // Canvas Pan/Zoom/Click/Hover
  const canvas = $("foMapCanvas");
  const findHit = (cx, cy) => {
    for (let i = state.hitTargets.length - 1; i >= 0; i -= 1) {
      const t = state.hitTargets[i];
      if (Math.hypot(cx - t.x, cy - t.y) <= t.r) return t;
    }
    return null;
  };
  canvas.addEventListener("mousedown", (ev) => {
    state.dragging = true;
    state.dragStart = { x: ev.clientX, y: ev.clientY, lat: state.cam.lat, lng: state.cam.lng };
  });
  window.addEventListener("mousemove", (ev) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    if (state.dragging && state.data) {
      const scale = Math.pow(2, state.cam.zoom) * 28;
      const cosLat = Math.cos((state.cam.lat * Math.PI) / 180);
      state.cam.lng = state.dragStart.lng - (ev.clientX - state.dragStart.x) / (scale * cosLat);
      state.cam.lat = state.dragStart.lat + (ev.clientY - state.dragStart.y) / scale;
      drawMap();
      return;
    }
    if (!state.data) return;
    const hit = cx >= 0 && cy >= 0 && cx <= rect.width && cy <= rect.height ? findHit(cx, cy) : null;
    const tip = $("foMapTooltip");
    if (hit && tip) {
      clearEl(tip);
      tip.appendChild(makeEl("strong", "", hit.name));
      tip.appendChild(document.createElement("br"));
      tip.appendChild(makeEl("span", "", hit.sub || ""));
      tip.hidden = false;
    } else if (tip) {
      tip.hidden = true;
    }
  });
  window.addEventListener("mouseup", (ev) => {
    if (!state.dragging) return;
    const moved = Math.hypot(ev.clientX - state.dragStart.x, ev.clientY - state.dragStart.y);
    state.dragging = false;
    if (moved < 5 && state.data) {
      const rect = canvas.getBoundingClientRect();
      const hit = findHit(ev.clientX - rect.left, ev.clientY - rect.top);
      if (hit && hit.kind === "account") selectScenario("account", hit.id, false);
    }
  });
  canvas.addEventListener("wheel", (ev) => {
    if (!state.data) return;
    ev.preventDefault();
    const dz = ev.deltaY < 0 ? 0.35 : -0.35;
    state.cam.zoom = Math.max(6.8, Math.min(14.5, state.cam.zoom + dz));
    drawMap();
  }, { passive: false });

  window.addEventListener("resize", () => { if (state.data) drawMap(); });
  window.addEventListener("alphasort:scheme-changed", () => { if (state.data) drawMap(); });

  window.addEventListener("DOMContentLoaded", () => {
    if (!window.ALPHASORT_VAULT) return;
    const fragTok = window.ALPHASORT_VAULT.extractUrlFragmentToken();
    const sessTok = fragTok || window.ALPHASORT_VAULT.loadSessionToken();
    if (sessTok) {
      $("ndaTokenInput").value = sessTok;
      attemptUnlock(sessTok, !fragTok);
    }
  });
})();
