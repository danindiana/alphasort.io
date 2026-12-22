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

  /* 2. Interactive Verticals Category Filter */
  const filterBtns = Array.from(document.querySelectorAll("[data-filter]"));
  const cards = Array.from(document.querySelectorAll("[data-category]"));
  const countEl = document.getElementById("verticalCount");

  if (filterBtns.length && cards.length) {
    const applyFilter = (category) => {
      let visible = 0;
      cards.forEach((card) => {
        const match = category === "all" || card.getAttribute("data-category") === category;
        card.hidden = !match;
        if (match) visible += 1;
      });
      filterBtns.forEach((btn) => {
        const active = btn.getAttribute("data-filter") === category;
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

  /* 5. Dynamic Mouse-Reactive WebAssembly Electric-Neuromorphic Background */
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
        const url = "assets/wasm/field.wasm?v=2.2.0";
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
        resizeCanvas();
        const seed = (Date.now() ^ 0x5f3759df) >>> 0;
        wasm.init(width, height, seed);

        const mem = wasm.memory;
        const nodesOff = wasm.nodes_ptr() >>> 2;
        const edgesOff = wasm.edges_ptr() >>> 2;
        const sparksOff = wasm.sparks_ptr() >>> 2;
        const wavesOff = wasm.waves_ptr() >>> 2;
        const clinksOff = wasm.cursor_links_ptr() >>> 2;

        let lastTs = performance.now();
        let frameIdx = 0;

        const renderFrame = (ts) => {
          const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
          lastTs = ts;
          frameIdx += 1;

          wasm.step(dt);

          const f32 = new Float32Array(mem.buffer);
          const nCount = wasm.node_count();
          const eCount = wasm.edges_len();
          const sCount = wasm.sparks_len();
          const wCount = wasm.waves_len();
          const cCount = wasm.cursor_links_len();
          const smoothPx = typeof wasm.pointer_x === "function" ? wasm.pointer_x() : pointerX;
          const smoothPy = typeof wasm.pointer_y === "function" ? wasm.pointer_y() : pointerY;
          const pStr = typeof wasm.pointer_strength === "function" ? wasm.pointer_strength() : (pointerActive ? 1 : 0);

          ctx.clearRect(0, 0, width, height);

          /* 1. Subtle hysteresis-smoothed electromagnetic cursor glow */
          if (pStr > 0.02) {
            const grad = ctx.createRadialGradient(smoothPx, smoothPy, 0, smoothPx, smoothPy, 195);
            grad.addColorStop(0, `rgba(0, 229, 255, ${(0.072 * pStr).toFixed(3)})`);
            grad.addColorStop(0.45, `rgba(129, 140, 248, ${(0.028 * pStr).toFixed(3)})`);
            grad.addColorStop(1, "rgba(5, 7, 11, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(smoothPx, smoothPy, 195, 0, Math.PI * 2);
            ctx.fill();
          }

          /* 2. Spatial synaptic lattice edges (restrained brightness for crisp text legibility) */
          ctx.lineCap = "round";
          for (let i = 0; i < eCount; i += 1) {
            const o = edgesOff + i * 5;
            const intensity = f32[o + 4];
            if (intensity < 0.02) continue;
            const alpha = Math.min(0.28, intensity * 0.22);
            ctx.strokeStyle = intensity > 0.55
              ? `rgba(0, 229, 255, ${alpha.toFixed(3)})`
              : `rgba(100, 148, 215, ${alpha.toFixed(3)})`;
            ctx.lineWidth = intensity > 0.6 ? 1.1 : 0.8;
            ctx.beginPath();
            ctx.moveTo(f32[o], f32[o + 1]);
            ctx.lineTo(f32[o + 2], f32[o + 3]);
            ctx.stroke();
          }

          /* 3. Magnetic cursor-to-node electric filaments (anchored to smoothed WASM pointer) */
          if (pStr > 0.02 && cCount > 0) {
            for (let i = 0; i < cCount; i += 1) {
              const o = clinksOff + i * 4;
              const nx = f32[o];
              const ny = f32[o + 1];
              const strg = f32[o + 2];
              const kind = f32[o + 3];
              const rgb = kind > 0.5 ? "129, 140, 248" : "0, 229, 255";
              drawLightning(
                smoothPx,
                smoothPy,
                nx,
                ny,
                frameIdx * 0.075 + i * 3.1,
                rgb,
                Math.min(0.42, (0.11 + strg * 0.36) * pStr),
                0.8 + strg * 0.55
              );
            }
          }

          /* 4. Radial click/tap electromagnetic shockwaves */
          for (let i = 0; i < wCount; i += 1) {
            const o = wavesOff + i * 4;
            const alpha = f32[o + 3];
            if (alpha <= 0.01) continue;
            ctx.strokeStyle = `rgba(0, 229, 255, ${(alpha * 0.24).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(f32[o], f32[o + 1], f32[o + 2], 0, Math.PI * 2);
            ctx.stroke();
          }

          /* 5. Action-potential electric sparks racing across edges (calm pace) */
          for (let i = 0; i < sCount; i += 1) {
            const o = sparksOff + i * 6;
            const x1 = f32[o];
            const y1 = f32[o + 1];
            const x2 = f32[o + 2];
            const y2 = f32[o + 3];
            const t = f32[o + 4];
            const kind = f32[o + 5];
            const rgb = kind > 0.5 ? "129, 140, 248" : "0, 229, 255";

            const tail = Math.max(0, t - 0.32);
            const sx = x1 + (x2 - x1) * tail;
            const sy = y1 + (y2 - y1) * tail;
            const hx = x1 + (x2 - x1) * t;
            const hy = y1 + (y2 - y1) * t;

            drawLightning(sx, sy, hx, hy, frameIdx * 0.11 + i * 5.7, rgb, 0.56, 1.25);

            ctx.fillStyle = "rgba(224, 249, 255, 0.78)";
            ctx.beginPath();
            ctx.arc(hx, hy, 1.9, 0, Math.PI * 2);
            ctx.fill();
          }

          /* 6. Neuromorphic soma nodes */
          for (let i = 0; i < nCount; i += 1) {
            const o = nodesOff + i * 6;
            const x = f32[o];
            const y = f32[o + 1];
            const charge = f32[o + 2];
            const depth = f32[o + 3];
            const r = (1.25 + depth * 1.0) + charge * 1.15;

            if (charge > 0.25) {
              ctx.fillStyle = `rgba(0, 229, 255, ${(charge * 0.14).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(x, y, r * 2.8, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = charge > 0.45
              ? `rgba(224, 249, 255, ${(0.42 + charge * 0.36).toFixed(3)})`
              : `rgba(148, 163, 184, ${(0.22 + depth * 0.24).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }

          if (running && !prefersReduced) {
            rafId = window.requestAnimationFrame(renderFrame);
          }
        };

        window.addEventListener("resize", () => {
          resizeCanvas();
          wasm.resize(width, height);
          if (prefersReduced) renderFrame(performance.now());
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
            const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
            if (tag === "input" || tag === "textarea" || tag === "select") return;
            pointerX = e.clientX;
            pointerY = e.clientY;
            pointerActive = true;
            wasm.set_pointer(pointerX, pointerY, 1);
            wasm.trigger_wave(pointerX, pointerY);
          }, { passive: true });

          document.addEventListener("visibilitychange", () => {
            running = !document.hidden;
            if (running) {
              lastTs = performance.now();
              window.cancelAnimationFrame(rafId);
              rafId = window.requestAnimationFrame(renderFrame);
            }
          });
        }

        rafId = window.requestAnimationFrame(renderFrame);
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
