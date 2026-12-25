(() => {
  "use strict";

  const cfg = window.ALPHASORT_CONFIG || {
    contactEmail: "hello@alphasort.com",
    foundersEmail: "founders@alphasort.com",
    formEndpoint: ""
  };

  /* 1. Mobile Navigation */
  const menuBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  if (menuBtn && navLinks) {
    const closeMenu = () => {
      navLinks.classList.remove("is-open");
      menuBtn.setAttribute("aria-expanded", "false");
    };
    menuBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }

  /* 2. Interactive Verticals Category Filter + Instant Keyword Search */
  const filterBtns = Array.from(document.querySelectorAll("[data-filter]"));
  const cards = Array.from(document.querySelectorAll("[data-category]"));
  const countEl = document.getElementById("verticalCount");
  const searchEl = document.getElementById("verticalSearch");
  let activeCat = "all";

  if (filterBtns.length && cards.length) {
    const applyFilter = (category) => {
      activeCat = category || activeCat;
      const q = searchEl ? searchEl.value.trim().toLowerCase() : "";
      let visible = 0;
      cards.forEach((card) => {
        const catOk = activeCat === "all" || card.getAttribute("data-category") === activeCat;
        const txtOk = !q || (card.textContent || "").toLowerCase().includes(q);
        const match = catOk && txtOk;
        card.hidden = !match;
        if (match) visible += 1;
      });
      filterBtns.forEach((btn) => {
        const active = btn.getAttribute("data-filter") === activeCat;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      if (countEl) {
        countEl.textContent = `Showing ${visible} of ${cards.length} verticals`;
      }
    };

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyFilter(btn.getAttribute("data-filter") || "all");
      });
    });
    if (searchEl) {
      searchEl.addEventListener("input", () => applyFilter(activeCat));
      searchEl.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && searchEl.value) {
          searchEl.value = "";
          applyFilter(activeCat);
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "/" && document.activeElement && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
          e.preventDefault();
          searchEl.focus();
        }
      });
    }
  }

  /* 2a. Interactive Public Facility Outcome Estimator */
  const estBtns = Array.from(document.querySelectorAll("[data-est-sites]"));
  const estMwh = document.getElementById("estMwh");
  const estBtu = document.getElementById("estBtu");
  const estCo2 = document.getElementById("estCo2");
  if (estBtns.length && estMwh && estBtu && estCo2) {
    const fmtK = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}M` : `${Math.round(n)}K`);
    estBtns.forEach((b) => {
      b.addEventListener("click", () => {
        const s = Number(b.getAttribute("data-est-sites")) || 5;
        estMwh.textContent = `${Math.round(s * 37).toLocaleString("en-US")}–${Math.round(s * 62).toLocaleString("en-US")} MWh/yr`;
        estBtu.textContent = `${fmtK(s * 14.4)}–${fmtK(s * 24.0)} BTU/hr`;
        estCo2.textContent = `${Math.round(s * 14.2).toLocaleString("en-US")}–${Math.round(s * 24.0).toLocaleString("en-US")} tCO₂e/yr`;
        estBtns.forEach((o) => {
          const on = o === b;
          o.classList.toggle("is-active", on);
          o.setAttribute("aria-pressed", String(on));
        });
      });
    });
  }

  /* 2b. Executive Stakeholder Role Lens Switcher */
  const LENS_COPY = {
    cto: ["Deterministic sub-millisecond coordination without global locks or host-copy overhead.", "Drop-in shadow-mode replay validates exact ordering and tail-latency elimination against production traffic before any live cutover.", "Inspect 14 Verticals →", "#verticals"],
    ciso: ["Cryptographically auditable execution perimeter alongside certified physical safety.", "Zero-trust mutual-NDA evaluation packs detail isolation boundaries, tamper-evident audit trails, and zero third-party telemetry.", "Open NDA Data Room →", "verticals/"],
    cfo: ["44%–93% facility power and cooling reduction with sub-year to 24-month payback envelopes.", "Compresses active electricity draw, thermal rejection, and rack footprint across legacy multi-node clusters without rip-and-replace risk.", "Review Power & Thermal →", "#efficiency"],
    investor: ["One deterministic core addressing fourteen high-consequence infrastructure verticals.", "Audited 36-month financial stress scenarios, unit economics, and interactive WebAssembly proofs live inside the Executive NDA Data Room.", "Enter Executive Data Room →", "verticals/"]
  };
  const lensBtns = Array.from(document.querySelectorAll("[data-lens]"));
  const lensHead = document.getElementById("lensHeadline");
  const lensBody = document.getElementById("lensBody");
  const lensCta = document.getElementById("lensCta");
  if (lensBtns.length && lensHead && lensBody && lensCta) {
    lensBtns.forEach((b) => {
      b.addEventListener("click", () => {
        const k = b.getAttribute("data-lens") || "cto";
        const d = LENS_COPY[k] || LENS_COPY.cto;
        lensHead.textContent = d[0];
        lensBody.textContent = d[1];
        lensCta.textContent = d[2];
        lensCta.setAttribute("href", d[3]);
        lensBtns.forEach((o) => {
          const on = o === b;
          o.classList.toggle("is-active", on);
          o.setAttribute("aria-selected", String(on));
        });
      });
    });
  }

  /* 2c. Sticky Header Scroll Progress Hairline & Active Section Spy */
  const progEl = document.getElementById("scrollProgress");
  const spyLinks = Array.from(document.querySelectorAll(".nav-links a[href^='#']"));
  if (progEl) {
    const syncScroll = () => {
      const h = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      progEl.value = Math.round(Math.min(1, Math.max(0, window.scrollY / h)) * 1000);
    };
    window.addEventListener("scroll", syncScroll, { passive: true });
    syncScroll();
  }
  if (spyLinks.length && "IntersectionObserver" in window) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = `#${en.target.id}`;
        spyLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === id));
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    spyLinks.forEach((a) => {
      const target = document.querySelector(a.getAttribute("href") || "");
      if (target) obs.observe(target);
    });
  }

  /* 3. Vertical Card -> Pre-Select Briefing Dropdown */
  const verticalSelect = document.getElementById("briefingVertical");
  const briefingSection = document.getElementById("briefing");
  const nameInput = document.getElementById("briefingName");

  document.querySelectorAll("[data-select-vertical]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-select-vertical");
      if (verticalSelect && val) {
        verticalSelect.value = val;
      }
      if (briefingSection) {
        briefingSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (nameInput) {
        window.setTimeout(() => nameInput.focus({ preventScroll: true }), 350);
      }
    });
  });

  /* 4. Stealth Briefing Intake Form (Serverless POST or Static Mailto + Clipboard) */
  const form = document.getElementById("briefingForm");
  const statusEl = document.getElementById("formStatus");
  const copyBtn = document.getElementById("copyBriefBtn");

  const readFormPayload = () => {
    if (!form) return null;
    const fd = new FormData(form);
    return {
      name: String(fd.get("name") || "").trim(),
      org: String(fd.get("organization") || "").trim(),
      email: String(fd.get("email") || "").trim(),
      inquiryType: String(fd.get("inquiryType") || "").trim(),
      vertical: String(fd.get("vertical") || "").trim(),
      notes: String(fd.get("notes") || "").trim()
    };
  };

  const formatBriefText = (p) => [
    "alphasort — Private Briefing Request (Mutual NDA)",
    "--------------------------------------------------",
    `Name:         ${p.name}`,
    `Organization: ${p.org}`,
    `Work Email:   ${p.email}`,
    `Inquiry Type: ${p.inquiryType}`,
    `Vertical:     ${p.vertical}`,
    `Context:      ${p.notes || "(none provided)"}`
  ].join("\n");

  const showStatus = (msg, isError) => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", Boolean(isError));
    statusEl.hidden = false;
  };

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = readFormPayload();
      if (!payload || !payload.name || !payload.org || !payload.email) {
        showStatus("Please complete your name, organization, and work email.", true);
        return;
      }

      if (cfg.formEndpoint) {
        try {
          const resp = await fetch(cfg.formEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload)
          });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          form.reset();
          showStatus("Briefing request received. Our team will respond with mutual NDA scheduling details.", false);
          return;
        } catch (_err) {
          showStatus(`Direct submission unavailable — opening your email client addressed to ${cfg.contactEmail}.`, true);
        }
      }

      const recipient = payload.inquiryType === "Investor Briefing"
        ? cfg.foundersEmail
        : cfg.contactEmail;
      const subject = encodeURIComponent(`[alphasort NDA Briefing] ${payload.vertical} — ${payload.org}`);
      const body = encodeURIComponent(formatBriefText(payload));
      window.location.href = `mailto:${recipient}?subject=${subject}&body=${body}`;
      showStatus(`Briefing draft prepared for ${recipient}. If your email client did not open, use "Copy Request" or email ${recipient} directly.`, false);
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const payload = readFormPayload();
      if (!payload || !payload.name || !payload.email) {
        showStatus("Fill in at least your name and work email before copying the briefing summary.", true);
        return;
      }
      const text = formatBriefText(payload);
      try {
        await navigator.clipboard.writeText(text);
        showStatus(`Briefing request copied to clipboard — send directly to ${cfg.contactEmail}.`, false);
      } catch (_err) {
        showStatus(`Clipboard blocked by browser — please email ${cfg.contactEmail} directly.`, true);
      }
    });
  }

  /* 5. Theme Switcher & Live Field Controls State (Persisted in localStorage) */
  const STORAGE_KEY = "alphasort_field_prefs_v1";
  const DEFAULTS = Object.freeze({
    theme: "dark",
    speed: 0.7,
    hysteresis: 68,
    brightness: 48,
    paused: false
  });

  const loadPrefs = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      const parsed = JSON.parse(raw);
      return {
        theme: parsed.theme === "light" ? "light" : "dark",
        speed: Number.isFinite(parsed.speed) ? Math.min(2.2, Math.max(0.2, parsed.speed)) : DEFAULTS.speed,
        hysteresis: Number.isFinite(parsed.hysteresis) ? Math.min(100, Math.max(0, parsed.hysteresis)) : DEFAULTS.hysteresis,
        brightness: Number.isFinite(parsed.brightness) ? Math.min(100, Math.max(0, parsed.brightness)) : DEFAULTS.brightness,
        paused: Boolean(parsed.paused)
      };
    } catch (_err) {
      return { ...DEFAULTS };
    }
  };

  const prefs = loadPrefs();
  const savePrefs = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_err) {
      /* ignore private-mode storage restrictions */
    }
  };

  let wasmRef = null;
  let resumeFieldLoop = null;
  let drawSingleFrame = null;

  const rootEl = document.documentElement;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeDarkBtn = document.getElementById("themeDarkBtn");
  const themeLightBtn = document.getElementById("themeLightBtn");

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
    if (themeDarkBtn && themeLightBtn) {
      const isLight = prefs.theme === "light";
      themeDarkBtn.classList.toggle("is-active", !isLight);
      themeDarkBtn.setAttribute("aria-pressed", String(!isLight));
      themeLightBtn.classList.toggle("is-active", isLight);
      themeLightBtn.setAttribute("aria-pressed", String(isLight));
    }
    savePrefs();
    if (drawSingleFrame) drawSingleFrame();
  };

  applyTheme(prefs.theme);

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      applyTheme(prefs.theme === "light" ? "dark" : "light");
    });
  }
  [themeDarkBtn, themeLightBtn].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener("click", () => {
      applyTheme(btn.getAttribute("data-set-theme") || "dark");
    });
  });

  /* Collapsible Field Controls Popover */
  const fxPanel = document.getElementById("fxPanel");
  const fxToggleBtn = document.getElementById("fxToggleBtn");
  const fxCloseBtn = document.getElementById("fxCloseBtn");
  const fxSpeedSlider = document.getElementById("fxSpeedSlider");
  const fxSpeedVal = document.getElementById("fxSpeedVal");
  const fxHystSlider = document.getElementById("fxHystSlider");
  const fxHystVal = document.getElementById("fxHystVal");
  const fxBrightSlider = document.getElementById("fxBrightSlider");
  const fxBrightVal = document.getElementById("fxBrightVal");
  const fxPauseBtn = document.getElementById("fxPauseBtn");
  const fxResetBtn = document.getElementById("fxResetBtn");

  const syncControlsUI = () => {
    if (fxSpeedSlider) fxSpeedSlider.value = String(prefs.speed);
    if (fxSpeedVal) fxSpeedVal.textContent = `${prefs.speed.toFixed(2).replace(/0$/, "")}×`;
    if (fxHystSlider) fxHystSlider.value = String(prefs.hysteresis);
    if (fxHystVal) fxHystVal.textContent = `${Math.round(prefs.hysteresis)}%`;
    if (fxBrightSlider) fxBrightSlider.value = String(prefs.brightness);
    if (fxBrightVal) fxBrightVal.textContent = `${Math.round(prefs.brightness)}%`;
    if (fxPauseBtn) {
      fxPauseBtn.textContent = prefs.paused ? "Resume Field" : "Pause Field";
      fxPauseBtn.setAttribute("aria-pressed", String(prefs.paused));
    }
    if (wasmRef) {
      if (typeof wasmRef.set_spark_speed === "function") wasmRef.set_spark_speed(prefs.speed);
      if (typeof wasmRef.set_hysteresis === "function") wasmRef.set_hysteresis(prefs.hysteresis / 100);
    }
  };

  syncControlsUI();

  if (fxToggleBtn && fxPanel) {
    const setPanelOpen = (open) => {
      fxPanel.hidden = !open;
      fxToggleBtn.setAttribute("aria-expanded", String(open));
    };
    fxToggleBtn.addEventListener("click", () => setPanelOpen(fxPanel.hidden));
    if (fxCloseBtn) fxCloseBtn.addEventListener("click", () => setPanelOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !fxPanel.hidden) setPanelOpen(false);
    });
  }

  if (fxSpeedSlider) {
    fxSpeedSlider.addEventListener("input", () => {
      prefs.speed = parseFloat(fxSpeedSlider.value);
      syncControlsUI();
      savePrefs();
    });
  }

  if (fxHystSlider) {
    fxHystSlider.addEventListener("input", () => {
      prefs.hysteresis = parseFloat(fxHystSlider.value);
      syncControlsUI();
      savePrefs();
    });
  }

  if (fxBrightSlider) {
    fxBrightSlider.addEventListener("input", () => {
      prefs.brightness = parseFloat(fxBrightSlider.value);
      syncControlsUI();
      savePrefs();
      if (prefs.paused && drawSingleFrame) drawSingleFrame();
    });
  }

  if (fxPauseBtn) {
    fxPauseBtn.addEventListener("click", () => {
      prefs.paused = !prefs.paused;
      syncControlsUI();
      savePrefs();
      if (!prefs.paused && resumeFieldLoop) resumeFieldLoop();
    });
  }

  if (fxResetBtn) {
    fxResetBtn.addEventListener("click", () => {
      prefs.speed = DEFAULTS.speed;
      prefs.hysteresis = DEFAULTS.hysteresis;
      prefs.brightness = DEFAULTS.brightness;
      prefs.paused = false;
      applyTheme(DEFAULTS.theme);
      syncControlsUI();
      savePrefs();
      if (resumeFieldLoop) resumeFieldLoop();
    });
  }

  /* 6. Dynamic Mouse-Reactive WebAssembly Electric-Neuromorphic Background */
  const canvas = document.getElementById("bgCanvas");
  const prefersReduced = Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  if (canvas) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (ctx) {
      let width = window.innerWidth;
      let height = window.innerHeight;
      let rafId = 0;
      let running = true;
      let pointerX = width * 0.5;
      let pointerY = height * 0.35;
      let pointerActive = false;

      const resizeCanvas = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      const drawLightning = (x1, y1, x2, y2, seed, color, alpha, lineWidth) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 6) return;
        const nx = -dy / len;
        const ny = dx / len;
        const amp = Math.min(11, len * 0.085);

        const s1 = Math.sin(seed * 12.9898) * amp;
        const s2 = Math.cos(seed * 78.233) * amp * 0.8;

        ctx.strokeStyle = `rgba(${color}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + dx * 0.33 + nx * s1, y1 + dy * 0.33 + ny * s1);
        ctx.lineTo(x1 + dx * 0.67 + nx * s2, y1 + dy * 0.67 + ny * s2);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };

      const loadWasmEngine = async () => {
        if (typeof WebAssembly !== "object") return null;
        const url = "assets/wasm/field.wasm?v=2.4.0";
        try {
          let result;
          if (typeof WebAssembly.instantiateStreaming === "function") {
            try {
              result = await WebAssembly.instantiateStreaming(fetch(url), {});
            } catch (_streamErr) {
              const resp = await fetch(url);
              const bytes = await resp.arrayBuffer();
              result = await WebAssembly.instantiate(bytes, {});
            }
          } else {
            const resp = await fetch(url);
            const bytes = await resp.arrayBuffer();
            result = await WebAssembly.instantiate(bytes, {});
          }
          return result.instance.exports;
        } catch (_err) {
          return null;
        }
      };

      const startWasmLoop = (wasm) => {
        wasmRef = wasm;
        resizeCanvas();
        const seed = (Date.now() ^ 0x5f3759df) >>> 0;
        wasm.init(width, height, seed);
        syncControlsUI();

        const mem = wasm.memory;
        const nodesOff = wasm.nodes_ptr() >>> 2;
        const edgesOff = wasm.edges_ptr() >>> 2;
        const sparksOff = wasm.sparks_ptr() >>> 2;
        const wavesOff = wasm.waves_ptr() >>> 2;
        const clinksOff = wasm.cursor_links_ptr() >>> 2;

        let lastTs = performance.now();
        let frameIdx = 0;

        const paintBuffers = () => {
          const bright = prefs.brightness / 100;
          ctx.clearRect(0, 0, width, height);
          if (bright <= 0.005) return;

          const isLight = prefs.theme === "light";
          const cPrimary = isLight ? "2, 132, 199" : "0, 229, 255";
          const cSecondary = isLight ? "79, 70, 229" : "129, 140, 248";
          const cEdgeBase = isLight ? "71, 85, 105" : "100, 148, 215";
          const cHead = isLight ? "15, 23, 42" : "224, 249, 255";
          const cNodeIdle = isLight ? "71, 85, 105" : "148, 163, 184";

          const f32 = new Float32Array(mem.buffer);
          const nCount = wasm.node_count();
          const eCount = wasm.edges_len();
          const sCount = wasm.sparks_len();
          const wCount = wasm.waves_len();
          const cCount = wasm.cursor_links_len();
          const smoothPx = typeof wasm.pointer_x === "function" ? wasm.pointer_x() : pointerX;
          const smoothPy = typeof wasm.pointer_y === "function" ? wasm.pointer_y() : pointerY;
          const pStr = typeof wasm.pointer_strength === "function" ? wasm.pointer_strength() : (pointerActive ? 1 : 0);

          ctx.save();
          ctx.globalAlpha = Math.min(1, bright * 1.18);

          /* 1. Subtle hysteresis-smoothed electromagnetic cursor glow */
          if (pStr > 0.02) {
            const grad = ctx.createRadialGradient(smoothPx, smoothPy, 0, smoothPx, smoothPy, 195);
            grad.addColorStop(0, `rgba(${cPrimary}, ${(0.095 * pStr).toFixed(3)})`);
            grad.addColorStop(0.45, `rgba(${cSecondary}, ${(0.036 * pStr).toFixed(3)})`);
            grad.addColorStop(1, isLight ? "rgba(244, 247, 251, 0)" : "rgba(5, 7, 11, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(smoothPx, smoothPy, 195, 0, Math.PI * 2);
            ctx.fill();
          }

          /* 2. Spatial synaptic lattice edges */
          ctx.lineCap = "round";
          for (let i = 0; i < eCount; i += 1) {
            const o = edgesOff + i * 5;
            const intensity = f32[o + 4];
            if (intensity < 0.02) continue;
            const alpha = Math.min(0.36, intensity * 0.28);
            ctx.strokeStyle = intensity > 0.55
              ? `rgba(${cPrimary}, ${alpha.toFixed(3)})`
              : `rgba(${cEdgeBase}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = intensity > 0.6 ? 1.15 : 0.8;
            ctx.beginPath();
            ctx.moveTo(f32[o], f32[o + 1]);
            ctx.lineTo(f32[o + 2], f32[o + 3]);
            ctx.stroke();
          }

          /* 3. Magnetic cursor-to-node electric filaments */
          if (pStr > 0.02 && cCount > 0) {
            for (let i = 0; i < cCount; i += 1) {
              const o = clinksOff + i * 4;
              const nx = f32[o];
              const ny = f32[o + 1];
              const strg = f32[o + 2];
              const kind = f32[o + 3];
              const rgb = kind > 0.5 ? cSecondary : cPrimary;
              drawLightning(
                smoothPx,
                smoothPy,
                nx,
                ny,
                frameIdx * 0.024 + i * 3.1,
                rgb,
                Math.min(0.52, (0.14 + strg * 0.42) * pStr),
                0.85 + strg * 0.55
              );
            }
          }

          /* 4. Radial click/tap electromagnetic shockwaves */
          for (let i = 0; i < wCount; i += 1) {
            const o = wavesOff + i * 4;
            const alpha = f32[o + 3];
            if (alpha <= 0.01) continue;
            ctx.strokeStyle = `rgba(${cPrimary}, ${(alpha * 0.30).toFixed(3)})`;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(f32[o], f32[o + 1], f32[o + 2], 0, Math.PI * 2);
            ctx.stroke();
          }

          /* 5. Action-potential electric sparks racing across edges */
          for (let i = 0; i < sCount; i += 1) {
            const o = sparksOff + i * 6;
            const x1 = f32[o];
            const y1 = f32[o + 1];
            const x2 = f32[o + 2];
            const y2 = f32[o + 3];
            const t = f32[o + 4];
            const kind = f32[o + 5];
            const rgb = kind > 0.5 ? cSecondary : cPrimary;

            const tail = Math.max(0, t - 0.28);
            const sx = x1 + (x2 - x1) * tail;
            const sy = y1 + (y2 - y1) * tail;
            const hx = x1 + (x2 - x1) * t;
            const hy = y1 + (y2 - y1) * t;

            drawLightning(sx, sy, hx, hy, frameIdx * 0.026 + i * 5.7, rgb, 0.68, 1.3);
          }

          /* 6. Neuromorphic soma nodes */
          for (let i = 0; i < nCount; i += 1) {
            const o = nodesOff + i * 6;
            const x = f32[o];
            const y = f32[o + 1];
            const charge = f32[o + 2];
            const depth = f32[o + 3];
            const r = (1.3 + depth * 1.0) + charge * 1.15;

            if (charge > 0.25) {
              ctx.fillStyle = `rgba(${cPrimary}, ${(charge * 0.18).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(x, y, r * 2.8, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = charge > 0.45
              ? `rgba(${cHead}, ${(0.48 + charge * 0.40).toFixed(3)})`
              : `rgba(${cNodeIdle}, ${(0.28 + depth * 0.28).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        };

        const renderFrame = (ts) => {
          const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
          lastTs = ts;
          frameIdx += 1;

          wasm.step(dt);
          paintBuffers();

          if (running && !prefersReduced && !prefs.paused) {
            rafId = window.requestAnimationFrame(renderFrame);
          }
        };

        drawSingleFrame = paintBuffers;
        resumeFieldLoop = () => {
          if (prefersReduced || prefs.paused || !running) {
            paintBuffers();
            return;
          }
          lastTs = performance.now();
          window.cancelAnimationFrame(rafId);
          rafId = window.requestAnimationFrame(renderFrame);
        };

        window.addEventListener("resize", () => {
          resizeCanvas();
          wasm.resize(width, height);
          if (prefersReduced || prefs.paused) paintBuffers();
        }, { passive: true });

        if (!prefersReduced) {
          window.addEventListener("pointermove", (e) => {
            pointerX = e.clientX;
            pointerY = e.clientY;
            pointerActive = true;
            wasm.set_pointer(pointerX, pointerY, 1);
          }, { passive: true });

          window.addEventListener("pointerleave", () => {
            pointerActive = false;
            wasm.set_pointer(pointerX, pointerY, 0);
          }, { passive: true });

          window.addEventListener("pointerdown", (e) => {
            const target = e.target;
            if (target && target.closest && target.closest(".fx-widget, input, textarea, select, button, a")) {
              return;
            }
            pointerX = e.clientX;
            pointerY = e.clientY;
            pointerActive = true;
            wasm.set_pointer(pointerX, pointerY, 1);
            wasm.trigger_wave(pointerX, pointerY);
          }, { passive: true });

          document.addEventListener("visibilitychange", () => {
            running = !document.hidden;
            if (running && !prefs.paused) {
              lastTs = performance.now();
              window.cancelAnimationFrame(rafId);
              rafId = window.requestAnimationFrame(renderFrame);
            }
          });
        }

        if (prefs.paused || prefersReduced) {
          wasm.step(0.016);
          paintBuffers();
        } else {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      };

      const startJsFallback = () => {
        resizeCanvas();
        const nodes = [];
        const count = 30;
        for (let i = 0; i < count; i += 1) {
          nodes.push({
            x: ((i * 197.3) % 100) / 100 * width,
            y: ((i * 73.7 + 19) % 100) / 100 * height,
            vx: (i % 2 === 0 ? 1 : -1) * 0.16,
            vy: (i % 3 === 0 ? 1 : -1) * 0.12
          });
        }
        const tick = () => {
          if (!running) return;
          ctx.clearRect(0, 0, width, height);
          for (let i = 0; i < nodes.length; i += 1) {
            const n = nodes[i];
            n.x += n.vx;
            n.y += n.vy;
            if (n.x < 10 || n.x > width - 10) n.vx *= -1;
            if (n.y < 10 || n.y > height - 10) n.vy *= -1;
            ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
            ctx.beginPath();
            ctx.arc(n.x, n.y, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          if (!prefersReduced) rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      };

      loadWasmEngine().then((wasm) => {
        if (wasm && typeof wasm.init === "function" && typeof wasm.step === "function") {
          startWasmLoop(wasm);
        } else {
          startJsFallback();
        }
      });
    }
  }
})();
