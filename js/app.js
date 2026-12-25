(() => {
"use strict";
const cfg = window.ALPHASORT_CONFIG || { contactEmail: "hello@alphasort.com", foundersEmail: "founders@alphasort.com", formEndpoint: "" };
const UI = window.ALPHASORT_UI;
const byId = (id) => document.getElementById(id);
const qAll = (sel) => Array.from(document.querySelectorAll(sel));

if (UI) UI.initMobileNav();

const filterBtns = qAll("[data-filter]");
const familyBtns = qAll("[data-family-select]");
const cards = qAll("[data-category]");
const countEl = byId("verticalCount");
const searchEl = byId("verticalSearch");
let activeCat = "all";
let activeFamily = "all";

if (filterBtns.length && cards.length) {
  const applyFilter = (category, family) => {
    if (category !== undefined) activeCat = category;
    if (family !== undefined) activeFamily = family;
    const q = searchEl ? searchEl.value.trim().toLowerCase() : "";
    let visible = 0;
    cards.forEach((c) => {
      const ok = (activeCat === "all" || c.getAttribute("data-category") === activeCat)
        && (activeFamily === "all" || c.getAttribute("data-family") === activeFamily)
        && (!q || (c.textContent || "").toLowerCase().includes(q));
      c.hidden = !ok;
      if (ok) visible += 1;
    });
    filterBtns.forEach((b) => { const on = b.getAttribute("data-filter") === activeCat; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", String(on)); });
    familyBtns.forEach((b) => { const on = b.getAttribute("data-family-select") === activeFamily; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", String(on)); });
    if (countEl) countEl.textContent = `Showing ${visible} of ${cards.length} verticals`;
  };
  filterBtns.forEach((b) => b.addEventListener("click", () => applyFilter(b.getAttribute("data-filter") || "all", "all")));
  familyBtns.forEach((b) => b.addEventListener("click", () => { const t = b.getAttribute("data-family-select") || "all"; applyFilter("all", activeFamily === t ? "all" : t); }));
  if (searchEl) {
    searchEl.addEventListener("input", () => applyFilter(activeCat, activeFamily));
    searchEl.addEventListener("keydown", (e) => { if (e.key === "Escape" && searchEl.value) { searchEl.value = ""; applyFilter(activeCat, activeFamily); } });
    document.addEventListener("keydown", (e) => { if (e.key === "/" && document.activeElement && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); searchEl.focus(); } });
  }
}

const LENS = {
  cto: ["Deterministic sub-millisecond coordination without global locks or host-copy overhead.", "Drop-in shadow-mode replay validates exact ordering and tail-latency elimination against production traffic before any live cutover.", "Inspect Platform Architecture →", "#platform"],
  ciso: ["Cryptographically auditable execution perimeter alongside certified physical safety.", "Public Verification Center discloses our exact client-side AES-256-GCM vault threat model, claim provenance, and zero-tracking posture.", "Open Verification Center →", "verification/"],
  cfo: ["44%–93% modeled facility power and cooling reduction envelope with transparent PUE assumptions.", "Test site scale, PUE, and utility tariff assumptions locally and export scenario summaries for infrastructure diligence.", "Model Power & Thermal →", "#efficiency"],
  investor: ["One deterministic foundation spanning four product families and fourteen critical verticals.", "Audited 36-month stress scenarios, pre-commercial status disclosures, and encrypted WASM proofs live inside the Executive NDA Data Room.", "Enter Executive Data Room →", "verticals/"]
};
const lensBtns = qAll("[data-lens]");
const lensHead = byId("lensHeadline");
const lensBody = byId("lensBody");
const lensCta = byId("lensCta");
if (lensBtns.length && lensHead && lensBody && lensCta) {
  lensBtns.forEach((b) => b.addEventListener("click", () => {
    const d = LENS[b.getAttribute("data-lens") || "cto"] || LENS.cto;
    lensHead.textContent = d[0]; lensBody.textContent = d[1]; lensCta.textContent = d[2]; lensCta.setAttribute("href", d[3]);
    lensBtns.forEach((o) => { const on = o === b; o.classList.toggle("is-active", on); o.setAttribute("aria-selected", String(on)); });
  }));
}

const progEl = byId("scrollProgress");
const spyLinks = qAll(".nav-links a[href^='#']");
if (progEl) {
  const syncScroll = () => { const h = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); progEl.value = Math.round(Math.min(1, Math.max(0, window.scrollY / h)) * 1000); };
  window.addEventListener("scroll", syncScroll, { passive: true });
  syncScroll();
}
if (spyLinks.length && "IntersectionObserver" in window) {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (!en.isIntersecting) return; const id = `#${en.target.id}`; spyLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === id)); });
  }, { rootMargin: "-35% 0px -55% 0px" });
  spyLinks.forEach((a) => { const t = document.querySelector(a.getAttribute("href") || ""); if (t) obs.observe(t); });
}

const verticalSelect = byId("briefingVertical");
const briefingSection = byId("briefing");
const nameInput = byId("briefingName");
qAll("[data-select-vertical]").forEach((btn) => btn.addEventListener("click", () => {
  const v = btn.getAttribute("data-select-vertical");
  if (verticalSelect && v) verticalSelect.value = v;
  if (briefingSection) briefingSection.scrollIntoView({ behavior: "smooth", block: "start" });
  if (nameInput) window.setTimeout(() => nameInput.focus({ preventScroll: true }), 350);
}));

const form = byId("briefingForm");
const statusEl = byId("formStatus");
const copyBtn = byId("copyBriefBtn");
const readPayload = () => {
  if (!form) return null;
  const fd = new FormData(form);
  return { name: String(fd.get("name") || "").trim(), org: String(fd.get("organization") || "").trim(), email: String(fd.get("email") || "").trim(), inquiryType: String(fd.get("inquiryType") || "").trim(), evalMode: String(fd.get("evalMode") || "").trim(), vertical: String(fd.get("vertical") || "").trim(), notes: String(fd.get("notes") || "").trim() };
};
const formatBrief = (p) => ["alphasort — Private Briefing Request (Mutual NDA)", "--------------------------------------------------", `Name:            ${p.name}`, `Organization:    ${p.org}`, `Work Email:      ${p.email}`, `Inquiry Track:   ${p.inquiryType}`, `Evaluation Mode: ${p.evalMode}`, `Vertical:        ${p.vertical}`, `Context:         ${p.notes || "(none provided)"}`].join("\n");
const showStatus = (msg, err) => { if (!statusEl) return; statusEl.textContent = msg; statusEl.classList.toggle("is-error", Boolean(err)); statusEl.hidden = false; };

if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = readPayload();
    if (!p || !p.name || !p.org || !p.email) { showStatus("Please complete your name, organization, and work email.", true); return; }
    if (cfg.formEndpoint) {
      try {
        const r = await fetch(cfg.formEndpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(p) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        form.reset();
        showStatus("Briefing request received. Our team will respond with mutual NDA scheduling details.", false);
        return;
      } catch (_e) { showStatus(`Direct submission unavailable — opening your email client addressed to ${cfg.contactEmail}.`, true); }
    }
    const to = p.inquiryType === "Investor Briefing" ? cfg.foundersEmail : cfg.contactEmail;
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(`[alphasort NDA Briefing] ${p.vertical} — ${p.org}`)}&body=${encodeURIComponent(formatBrief(p))}`;
    showStatus(`Briefing draft prepared for ${to}. If your email client did not open, use "Copy Request" or email ${to} directly.`, false);
  });
}
if (copyBtn) {
  copyBtn.addEventListener("click", async () => {
    const p = readPayload();
    if (!p || !p.name || !p.email) { showStatus("Fill in at least your name and work email before copying the briefing summary.", true); return; }
    const ok = UI ? await UI.copyText(formatBrief(p)) : false;
    showStatus(ok ? `Briefing request copied to clipboard — send directly to ${cfg.contactEmail}.` : `Clipboard blocked by browser — please email ${cfg.contactEmail} directly.`, !ok);
  });
}

const KEY = "alphasort_field_prefs_v1";
const DEF = Object.freeze({ theme: "dark", speed: 0.7, hysteresis: 68, brightness: 48, paused: false });
const loadPrefs = () => {
  try {
    const r = window.localStorage.getItem(KEY);
    if (!r) return { ...DEF };
    const p = JSON.parse(r);
    return { theme: p.theme === "light" ? "light" : "dark", speed: Number.isFinite(p.speed) ? Math.min(2.2, Math.max(0.2, p.speed)) : DEF.speed, hysteresis: Number.isFinite(p.hysteresis) ? Math.min(100, Math.max(0, p.hysteresis)) : DEF.hysteresis, brightness: Number.isFinite(p.brightness) ? Math.min(100, Math.max(0, p.brightness)) : DEF.brightness, paused: Boolean(p.paused) };
  } catch (_e) { return { ...DEF }; }
};
const prefs = loadPrefs();
const savePrefs = () => { try { window.localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (_e) {} };
let wasmRef = null;
let resumeLoop = null;
let drawOne = null;
const themeCtrl = UI ? UI.initTheme((t) => { prefs.theme = t; savePrefs(); if (drawOne) drawOne(); }) : null;

const fxPanel = byId("fxPanel"), fxToggleBtn = byId("fxToggleBtn"), fxCloseBtn = byId("fxCloseBtn");
const fxSpeed = byId("fxSpeedSlider"), fxSpeedV = byId("fxSpeedVal"), fxHyst = byId("fxHystSlider"), fxHystV = byId("fxHystVal");
const fxBright = byId("fxBrightSlider"), fxBrightV = byId("fxBrightVal"), fxPause = byId("fxPauseBtn"), fxReset = byId("fxResetBtn");

const syncFx = () => {
  if (fxSpeed) fxSpeed.value = String(prefs.speed);
  if (fxSpeedV) fxSpeedV.textContent = `${prefs.speed.toFixed(2).replace(/0$/, "")}×`;
  if (fxHyst) fxHyst.value = String(prefs.hysteresis);
  if (fxHystV) fxHystV.textContent = `${Math.round(prefs.hysteresis)}%`;
  if (fxBright) fxBright.value = String(prefs.brightness);
  if (fxBrightV) fxBrightV.textContent = `${Math.round(prefs.brightness)}%`;
  if (fxPause) { fxPause.textContent = prefs.paused ? "Resume Field" : "Pause Field"; fxPause.setAttribute("aria-pressed", String(prefs.paused)); }
  if (wasmRef) {
    if (typeof wasmRef.set_spark_speed === "function") wasmRef.set_spark_speed(prefs.speed);
    if (typeof wasmRef.set_hysteresis === "function") wasmRef.set_hysteresis(prefs.hysteresis / 100);
  }
};
syncFx();

if (fxToggleBtn && fxPanel) {
  const setOpen = (o) => { fxPanel.hidden = !o; fxToggleBtn.setAttribute("aria-expanded", String(o)); };
  fxToggleBtn.addEventListener("click", () => setOpen(fxPanel.hidden));
  if (fxCloseBtn) fxCloseBtn.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !fxPanel.hidden) setOpen(false); });
}
if (fxSpeed) fxSpeed.addEventListener("input", () => { prefs.speed = parseFloat(fxSpeed.value); syncFx(); savePrefs(); });
if (fxHyst) fxHyst.addEventListener("input", () => { prefs.hysteresis = parseFloat(fxHyst.value); syncFx(); savePrefs(); });
if (fxBright) fxBright.addEventListener("input", () => { prefs.brightness = parseFloat(fxBright.value); syncFx(); savePrefs(); if (prefs.paused && drawOne) drawOne(); });
if (fxPause) fxPause.addEventListener("click", () => { prefs.paused = !prefs.paused; syncFx(); savePrefs(); if (!prefs.paused && resumeLoop) resumeLoop(); });
if (fxReset) fxReset.addEventListener("click", () => { Object.assign(prefs, DEF); if (themeCtrl) themeCtrl.set(DEF.theme); syncFx(); savePrefs(); if (resumeLoop) resumeLoop(); });

const canvas = byId("bgCanvas");
const reduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
if (canvas) {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (ctx) {
    let w = window.innerWidth, h = window.innerHeight, rafId = 0, run = true, px = w * 0.5, py = h * 0.35, pAct = false;
    const resize = () => { const d = Math.min(window.devicePixelRatio || 1, 2); w = window.innerWidth; h = window.innerHeight; canvas.width = Math.max(1, Math.floor(w * d)); canvas.height = Math.max(1, Math.floor(h * d)); ctx.setTransform(d, 0, 0, d, 0, 0); };
    const bolt = (x1, y1, x2, y2, seed, col, a, lw) => {
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      if (len < 6) return;
      const nx = -dy / len, ny = dx / len, amp = Math.min(11, len * 0.085);
      const s1 = Math.sin(seed * 12.9898) * amp, s2 = Math.cos(seed * 78.233) * amp * 0.8;
      ctx.strokeStyle = `rgba(${col},${a.toFixed(3)})`; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + dx * 0.33 + nx * s1, y1 + dy * 0.33 + ny * s1); ctx.lineTo(x1 + dx * 0.67 + nx * s2, y1 + dy * 0.67 + ny * s2); ctx.lineTo(x2, y2); ctx.stroke();
    };
    const loadWasm = async () => {
      if (typeof WebAssembly !== "object") return null;
      const u = "assets/wasm/field.wasm?v=3.4.0";
      try {
        if (typeof WebAssembly.instantiateStreaming === "function") {
          try { return (await WebAssembly.instantiateStreaming(fetch(u), {})).instance.exports; } catch (_s) {}
        }
        return (await WebAssembly.instantiate(await (await fetch(u)).arrayBuffer(), {})).instance.exports;
      } catch (_e) { return null; }
    };
    loadWasm().then((wasm) => {
      if (!wasm || typeof wasm.init !== "function") return;
      wasmRef = wasm; resize(); wasm.init(w, h, (Date.now() ^ 0x5f3759df) >>> 0); syncFx();
      const mem = wasm.memory, nO = wasm.nodes_ptr() >>> 2, eO = wasm.edges_ptr() >>> 2, sO = wasm.sparks_ptr() >>> 2, wO = wasm.waves_ptr() >>> 2, cO = wasm.cursor_links_ptr() >>> 2;
      let lastTs = performance.now(), fIdx = 0;
      const paint = () => {
        const br = prefs.brightness / 100;
        ctx.clearRect(0, 0, w, h);
        if (br <= 0.005) return;
        const lt = prefs.theme === "light";
        const c1 = lt ? "2,132,199" : "0,229,255", c2 = lt ? "79,70,229" : "129,140,248", cE = lt ? "71,85,105" : "100,148,215", cH = lt ? "15,23,42" : "224,249,255", cI = lt ? "71,85,105" : "148,163,184";
        const f = new Float32Array(mem.buffer);
        const nC = wasm.node_count(), eC = wasm.edges_len(), sC = wasm.sparks_len(), wC = wasm.waves_len(), cC = wasm.cursor_links_len();
        const sx = typeof wasm.pointer_x === "function" ? wasm.pointer_x() : px, sy = typeof wasm.pointer_y === "function" ? wasm.pointer_y() : py;
        const ps = typeof wasm.pointer_strength === "function" ? wasm.pointer_strength() : (pAct ? 1 : 0);
        ctx.save(); ctx.globalAlpha = Math.min(1, br * 1.18);
        if (ps > 0.02) {
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 195);
          g.addColorStop(0, `rgba(${c1},${(0.095 * ps).toFixed(3)})`); g.addColorStop(0.45, `rgba(${c2},${(0.036 * ps).toFixed(3)})`); g.addColorStop(1, lt ? "rgba(244,247,251,0)" : "rgba(5,7,11,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 195, 0, Math.PI * 2); ctx.fill();
        }
        ctx.lineCap = "round";
        for (let i = 0; i < eC; i += 1) {
          const o = eO + i * 5, it = f[o + 4];
          if (it < 0.02) continue;
          ctx.strokeStyle = it > 0.55 ? `rgba(${c1},${Math.min(0.36, it * 0.28).toFixed(3)})` : `rgba(${cE},${Math.min(0.36, it * 0.28).toFixed(3)})`;
          ctx.lineWidth = it > 0.6 ? 1.15 : 0.8; ctx.beginPath(); ctx.moveTo(f[o], f[o + 1]); ctx.lineTo(f[o + 2], f[o + 3]); ctx.stroke();
        }
        if (ps > 0.02 && cC > 0) for (let i = 0; i < cC; i += 1) { const o = cO + i * 4, st = f[o + 2]; bolt(sx, sy, f[o], f[o + 1], fIdx * 0.024 + i * 3.1, f[o + 3] > 0.5 ? c2 : c1, Math.min(0.52, (0.14 + st * 0.42) * ps), 0.85 + st * 0.55); }
        for (let i = 0; i < wC; i += 1) { const o = wO + i * 4; if (f[o + 3] <= 0.01) continue; ctx.strokeStyle = `rgba(${c1},${(f[o + 3] * 0.3).toFixed(3)})`; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(f[o], f[o + 1], f[o + 2], 0, Math.PI * 2); ctx.stroke(); }
        for (let i = 0; i < sC; i += 1) { const o = sO + i * 6, x1 = f[o], y1 = f[o + 1], x2 = f[o + 2], y2 = f[o + 3], t = f[o + 4], tl = Math.max(0, t - 0.28); bolt(x1 + (x2 - x1) * tl, y1 + (y2 - y1) * tl, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, fIdx * 0.026 + i * 5.7, f[o + 5] > 0.5 ? c2 : c1, 0.68, 1.3); }
        for (let i = 0; i < nC; i += 1) {
          const o = nO + i * 6, x = f[o], y = f[o + 1], ch = f[o + 2], dp = f[o + 3], r = 1.3 + dp + ch * 1.15;
          if (ch > 0.25) { ctx.fillStyle = `rgba(${c1},${(ch * 0.18).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r * 2.8, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = ch > 0.45 ? `rgba(${cH},${(0.48 + ch * 0.4).toFixed(3)})` : `rgba(${cI},${(0.28 + dp * 0.28).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      };
      const frame = (ts) => { const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000)); lastTs = ts; fIdx += 1; wasm.step(dt); paint(); if (run && !reduced && !prefs.paused) rafId = window.requestAnimationFrame(frame); };
      drawOne = paint;
      resumeLoop = () => { if (reduced || prefs.paused || !run) { paint(); return; } lastTs = performance.now(); window.cancelAnimationFrame(rafId); rafId = window.requestAnimationFrame(frame); };
      window.addEventListener("resize", () => { resize(); wasm.resize(w, h); if (reduced || prefs.paused) paint(); }, { passive: true });
      if (!reduced) {
        window.addEventListener("pointermove", (e) => { px = e.clientX; py = e.clientY; pAct = true; wasm.set_pointer(px, py, 1); }, { passive: true });
        window.addEventListener("pointerleave", () => { pAct = false; wasm.set_pointer(px, py, 0); }, { passive: true });
        window.addEventListener("pointerdown", (e) => { if (e.target && e.target.closest && e.target.closest(".fx-widget,input,textarea,select,button,a")) return; px = e.clientX; py = e.clientY; pAct = true; wasm.set_pointer(px, py, 1); wasm.trigger_wave(px, py); }, { passive: true });
        document.addEventListener("visibilitychange", () => { run = !document.hidden; if (run && !prefs.paused) { lastTs = performance.now(); window.cancelAnimationFrame(rafId); rafId = window.requestAnimationFrame(frame); } });
      }
      if (prefs.paused || reduced) { wasm.step(0.016); paint(); } else rafId = window.requestAnimationFrame(frame);
    });
  }
}
})();
