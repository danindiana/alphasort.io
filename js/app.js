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

  /* 5. Lightweight Ambient Neuromorphic-Electric Hero Pulse Canvas */
  const canvas = document.getElementById("heroCanvas");
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (canvas && !prefersReduced) {
    const ctx = canvas.getContext("2d");
    if (ctx) {
      let width = 0;
      let height = 0;
      let rafId = 0;
      let active = true;
      const nodes = [];
      const pulses = [];

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = rect.width;
        height = rect.height;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        nodes.length = 0;
        const count = Math.max(16, Math.min(34, Math.floor(width / 42)));
        for (let i = 0; i < count; i += 1) {
          nodes.push({
            x: ((i * 197.3) % 100) / 100 * width,
            y: ((i * 73.7 + 19) % 100) / 100 * height,
            vx: ((i % 2 === 0 ? 1 : -1) * (0.08 + (i % 5) * 0.025)),
            vy: ((i % 3 === 0 ? 1 : -1) * (0.06 + (i % 4) * 0.02)),
            r: 1.4 + (i % 3) * 0.55
          });
        }
      };

      const spawnPulse = () => {
        if (nodes.length < 2 || pulses.length > 7) return;
        const a = Math.floor(Math.random() * nodes.length);
        let best = -1;
        let bestDist = 230;
        for (let i = 0; i < nodes.length; i += 1) {
          if (i === a) continue;
          const d = Math.hypot(nodes[i].x - nodes[a].x, nodes[i].y - nodes[a].y);
          if (d > 50 && d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
        if (best >= 0) {
          pulses.push({ a, b: best, t: 0, speed: 0.018 + Math.random() * 0.016, indigo: Math.random() > 0.55 });
        }
      };

      let frame = 0;
      const tick = () => {
        if (!active) return;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 10 || n.x > width - 10) n.vx *= -1;
          if (n.y < 10 || n.y > height - 10) n.vy *= -1;
        }

        for (let i = 0; i < nodes.length; i += 1) {
          for (let j = i + 1; j < nodes.length; j += 1) {
            const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
            if (d < 195) {
              const alpha = (1 - d / 195) * 0.14;
              ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(nodes[i].x, nodes[i].y);
              ctx.lineTo(nodes[j].x, nodes[j].y);
              ctx.stroke();
            }
          }
        }

        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          ctx.fillStyle = "rgba(148, 163, 184, 0.38)";
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fill();
        }

        if (frame % 26 === 0) spawnPulse();
        for (let i = pulses.length - 1; i >= 0; i -= 1) {
          const p = pulses[i];
          p.t += p.speed;
          if (p.t >= 1) {
            pulses.splice(i, 1);
            continue;
          }
          const na = nodes[p.a];
          const nb = nodes[p.b];
          const x = na.x + (nb.x - na.x) * p.t;
          const y = na.y + (nb.y - na.y) * p.t;
          const color = p.indigo ? "129, 140, 248" : "0, 229, 255";
          ctx.fillStyle = `rgba(${color}, 0.9)`;
          ctx.beginPath();
          ctx.arc(x, y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        frame += 1;
        rafId = window.requestAnimationFrame(tick);
      };

      resize();
      window.addEventListener("resize", resize, { passive: true });
      document.addEventListener("visibilitychange", () => {
        active = !document.hidden;
        if (active) {
          window.cancelAnimationFrame(rafId);
          rafId = window.requestAnimationFrame(tick);
        }
      });
      rafId = window.requestAnimationFrame(tick);
    }
  }
})();
