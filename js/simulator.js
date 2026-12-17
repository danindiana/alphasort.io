/**
 * Interactive ZEMIZDAT Crowd Carousel & Per-Session CFO Re-Trim Visualizer.
 * Pure client-side HTML5 Canvas simulation illustrating:
 *   1. Store-carry-forward anonymous BLE 5.4 extended advertising (LISTEN vs COURIER).
 *   2. Per-session HFXO crystal load-cap re-trim (zm_cfo) vs fixed-crystal RF fingerprinting.
 */
(function () {
  const crowdCanvas = document.getElementById("crowdCanvas");
  const cfoCanvas = document.getElementById("cfoCanvas");
  if (!crowdCanvas || !cfoCanvas) return;

  const ctx = crowdCanvas.getContext("2d");
  const cctx = cfoCanvas.getContext("2d");
  if (!ctx || !cctx) return;

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const state = {
    mode: "COURIER", // "COURIER" | "LISTEN"
    cfoTrim: true,
    pamphletGen: 1,
    txCount: 0,
    nodes: [],
    pulses: [],
    cfoHistory: [],
  };

  const MODE_COURIER_BTN = document.getElementById("btnModeCourier");
  const MODE_LISTEN_BTN = document.getElementById("btnModeListen");
  const PUBLISH_BTN = document.getElementById("btnPublish");
  const CFO_TOGGLE_BTN = document.getElementById("btnToggleCfo");
  const M_REACHED = document.getElementById("metricReached");
  const M_TX = document.getElementById("metricTx");
  const M_LINK = document.getElementById("metricLink");
  const CFO_READOUT = document.getElementById("cfoReadout");

  let lastReachedText = "";
  let lastTxText = "";

  function resizeCanvas(canvas, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(240, canvas.clientWidth || canvas.parentElement.clientWidth || 640);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(cssHeight * dpr);
    const context = canvas.getContext("2d");
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h: cssHeight };
  }

  let crowdDim = resizeCanvas(crowdCanvas, 360);
  let cfoDim = resizeCanvas(cfoCanvas, 215);

  function initNodes() {
    state.nodes = [];
    const total = 15;
    for (let i = 0; i < total; i++) {
      const isSelf = i === 0;
      const isCourier = i < 7;
      state.nodes.push({
        id: i,
        isSelf,
        role: isSelf ? state.mode : isCourier ? "COURIER" : "LISTEN",
        x: isSelf ? crowdDim.w * 0.28 : 45 + Math.random() * Math.max(40, crowdDim.w - 90),
        y: isSelf ? crowdDim.h * 0.5 : 40 + Math.random() * (crowdDim.h - 80),
        vx: (Math.random() - 0.5) * 0.65,
        vy: (Math.random() - 0.5) * 0.65,
        hasGen: isSelf ? state.pamphletGen : i === 1 ? state.pamphletGen : 0,
        cooldown: 25 + Math.floor(Math.random() * 70),
      });
    }
  }

  function seedCfoHistory() {
    state.cfoHistory = [];
    for (let s = 0; s < 14; s++) {
      const base = 7.4; // Fixed crystal bias (ppm)
      const jitter = (Math.random() - 0.5) * 0.4;
      const trimmed = (Math.random() - 0.5) * 28.0; // Within +/-15 ppm W
      state.cfoHistory.push({
        session: s + 1,
        fixedPpm: base + jitter,
        trimPpm: Math.max(-15, Math.min(15, trimmed)),
      });
    }
  }

  function pushCfoPoint() {
    if (state.cfoHistory.length === 0) return;
    state.cfoHistory.shift();
    state.cfoHistory.push({
      session: state.cfoHistory[state.cfoHistory.length - 1].session + 1,
      fixedPpm: 7.4 + (Math.random() - 0.5) * 0.45,
      trimPpm: (Math.random() - 0.5) * 29.0,
    });
  }

  function updateUI() {
    if (MODE_COURIER_BTN) {
      const isCourier = state.mode === "COURIER";
      MODE_COURIER_BTN.classList.toggle("active", isCourier);
      MODE_COURIER_BTN.setAttribute("aria-pressed", String(isCourier));
    }
    if (MODE_LISTEN_BTN) {
      const isListen = state.mode === "LISTEN";
      MODE_LISTEN_BTN.classList.toggle("active-listen", isListen);
      MODE_LISTEN_BTN.setAttribute("aria-pressed", String(isListen));
    }
    if (CFO_TOGGLE_BTN) {
      CFO_TOGGLE_BTN.classList.toggle("active", state.cfoTrim);
      CFO_TOGGLE_BTN.setAttribute("aria-pressed", String(state.cfoTrim));
      CFO_TOGGLE_BTN.textContent = state.cfoTrim ? "zm_cfo: ON (±15 ppm)" : "zm_cfo: OFF (Fixed XTAL)";
    }
    if (M_LINK) {
      M_LINK.classList.remove("metric-green", "metric-amber", "metric-signal");
      if (state.mode === "LISTEN") {
        M_LINK.textContent = "0.00 (Silent)";
        M_LINK.classList.add("metric-green");
      } else if (state.cfoTrim) {
        M_LINK.textContent = "~0.06 (Near chance)";
        M_LINK.classList.add("metric-amber");
      } else {
        M_LINK.textContent = "~0.54 (Linkable)";
        M_LINK.classList.add("metric-signal");
      }
    }
    const txText = state.mode === "LISTEN" ? "0 TX (Silent)" : `${state.txCount} anon adv`;
    if (M_TX && txText !== lastTxText) {
      lastTxText = txText;
      M_TX.textContent = txText;
    }
    if (CFO_READOUT) {
      if (state.mode === "LISTEN") {
        CFO_READOUT.textContent = "LISTEN mode (I5 interlock): 0 RF transmissions — SDR observer detects nothing";
      } else {
        CFO_READOUT.textContent = state.cfoTrim
          ? "Per-session INTCAP redraw: W = ±15 ppm inside ±50 ppm BLE limit"
          : "Fixed crystal offset (~+7.4 ppm): SDR observer links sightings";
      }
    }
  }

  function renderOnce() {
    drawCrowd(0);
    drawCfo();
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    if (state.nodes[0]) state.nodes[0].role = nextMode;
    updateUI();
    if (!rafId) renderOnce();
  }

  if (MODE_COURIER_BTN) MODE_COURIER_BTN.addEventListener("click", () => setMode("COURIER"));
  if (MODE_LISTEN_BTN) MODE_LISTEN_BTN.addEventListener("click", () => setMode("LISTEN"));
  if (CFO_TOGGLE_BTN) {
    CFO_TOGGLE_BTN.addEventListener("click", () => {
      state.cfoTrim = !state.cfoTrim;
      updateUI();
      if (!rafId) renderOnce();
    });
  }
  if (PUBLISH_BTN) {
    PUBLISH_BTN.addEventListener("click", () => {
      state.pamphletGen += 1;
      state.pulses = [];
      // In LISTEN mode, your own node is RF-silent (I5) so a nearby peer courier originates the pamphlet
      state.nodes.forEach((n) => {
        if (state.mode === "LISTEN") {
          n.hasGen = n.id === 1 ? state.pamphletGen : 0;
        } else {
          n.hasGen = n.isSelf || n.id === 1 ? state.pamphletGen : 0;
        }
      });
      if (state.mode === "COURIER") {
        state.txCount += 1;
        pushCfoPoint();
      }
      // Under prefers-reduced-motion, perform deterministic static propagation hops so the button still demonstrates reach
      if (reducedMotionQuery.matches) {
        const range = Math.min(135, Math.max(95, crowdDim.w * 0.2));
        for (let hop = 0; hop < 3; hop++) {
          const senders = state.nodes.filter(
            (n) => n.role === "COURIER" && n.hasGen === state.pamphletGen
          );
          for (const s of senders) {
            for (const peer of state.nodes) {
              if (peer.id === s.id) continue;
              if (Math.hypot(peer.x - s.x, peer.y - s.y) <= range) {
                peer.hasGen = state.pamphletGen;
              }
            }
          }
        }
      }
      if (!rafId) renderOnce();
    });
  }

  window.addEventListener("resize", () => {
    crowdDim = resizeCanvas(crowdCanvas, 360);
    cfoDim = resizeCanvas(cfoCanvas, 215);
    if (!rafId) renderOnce();
  });

  function drawCrowd(stepScale) {
    const { w, h } = crowdDim;
    ctx.clearRect(0, 0, w, h);

    // Subtle technical grid
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const range = Math.min(135, Math.max(95, w * 0.2));

    // Update node motion & trigger anonymous broadcasts (dt-normalized to 60 fps baseline)
    for (const n of state.nodes) {
      if (stepScale > 0) {
        n.x += n.vx * stepScale;
        n.y += n.vy * stepScale;
        if (n.x < 26 || n.x > w - 26) n.vx *= -1;
        if (n.y < 26 || n.y > h - 26) n.vy *= -1;
      }
      n.x = Math.max(24, Math.min(w - 24, n.x));
      n.y = Math.max(24, Math.min(h - 24, n.y));

      if (stepScale > 0 && n.role === "COURIER" && n.hasGen === state.pamphletGen) {
        n.cooldown -= stepScale;
        if (n.cooldown <= 0) {
          n.cooldown = 75 + Math.floor(Math.random() * 55);
          state.pulses.push({ x: n.x, y: n.y, r: 8, maxR: range, alpha: 0.75, fromSelf: n.isSelf });
          if (n.isSelf) state.txCount += 1;
          for (const peer of state.nodes) {
            if (peer.id === n.id) continue;
            const d = Math.hypot(peer.x - n.x, peer.y - n.y);
            if (d <= range && peer.hasGen < state.pamphletGen) {
              peer.hasGen = state.pamphletGen;
            }
          }
        }
      }
    }

    // Draw RF broadcast pulses
    for (let i = state.pulses.length - 1; i >= 0; i--) {
      const p = state.pulses[i];
      if (stepScale > 0) {
        p.r += 2.2 * stepScale;
        p.alpha *= Math.pow(0.965, stepScale);
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = p.fromSelf
        ? `rgba(255, 77, 26, ${p.alpha.toFixed(3)})`
        : `rgba(255, 176, 32, ${(p.alpha * 0.65).toFixed(3)})`;
      ctx.lineWidth = p.fromSelf ? 2 : 1.2;
      ctx.stroke();
      if (p.r >= p.maxR || p.alpha < 0.03) state.pulses.splice(i, 1);
    }

    // Draw nodes
    let reached = 0;
    for (const n of state.nodes) {
      const hasDoc = n.hasGen === state.pamphletGen;
      if (hasDoc) reached += 1;

      ctx.beginPath();
      ctx.arc(n.x, n.y, n.isSelf ? 9 : 6, 0, Math.PI * 2);
      if (n.isSelf) {
        ctx.fillStyle = n.role === "LISTEN" ? "#2ee59d" : "#ff4d1a";
      } else if (hasDoc) {
        ctx.fillStyle = n.role === "COURIER" ? "#ffb020" : "#52c7ff";
      } else {
        ctx.fillStyle = "#3a4152";
      }
      ctx.fill();

      if (n.isSelf) {
        ctx.strokeStyle = "#f4f2ec";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#f4f2ec";
        const label = `YOU (${n.role})`;
        const labelW = ctx.measureText(label).width;
        const labelX = n.x + 13 + labelW > w - 8 ? Math.max(8, n.x - 13 - labelW) : n.x + 13;
        ctx.fillText(label, labelX, n.y + 4);
      }
    }

    const reachedText = `${reached}/${state.nodes.length} nodes`;
    if (M_REACHED && reachedText !== lastReachedText) {
      lastReachedText = reachedText;
      M_REACHED.textContent = reachedText;
    }
    const txText = state.mode === "LISTEN" ? "0 TX (Silent)" : `${state.txCount} anon adv`;
    if (M_TX && txText !== lastTxText) {
      lastTxText = txText;
      M_TX.textContent = txText;
    }
  }

  function drawCfo() {
    const { w, h } = cfoDim;
    cctx.clearRect(0, 0, w, h);

    const padX = 56;
    const padY = 22;
    const plotW = Math.max(40, w - padX - 18);
    const plotH = h - padY * 2;
    const midY = padY + plotH / 2;

    // Bluetooth +/-50 ppm outer limit band (scaled to +/-30 ppm display window)
    const yFromPpm = (ppm) => midY - (ppm / 30) * (plotH / 2);

    // +/-15 ppm target W band
    cctx.fillStyle = "rgba(46, 229, 157, 0.06)";
    cctx.fillRect(padX, yFromPpm(15), plotW, yFromPpm(-15) - yFromPpm(15));

    // Horizontal reference lines
    const refs = [
      { ppm: 15, label: "+15 ppm", color: "rgba(46,229,157,0.35)" },
      { ppm: 0, label: "0 ppm", color: "rgba(255,255,255,0.16)" },
      { ppm: -15, label: "-15 ppm", color: "rgba(46,229,157,0.35)" },
    ];
    cctx.font = "10px 'JetBrains Mono', monospace";
    for (const r of refs) {
      const y = yFromPpm(r.ppm);
      cctx.beginPath();
      cctx.setLineDash(r.ppm === 0 ? [] : [4, 4]);
      cctx.moveTo(padX, y);
      cctx.lineTo(padX + plotW, y);
      cctx.strokeStyle = r.color;
      cctx.stroke();
      cctx.setLineDash([]);
      cctx.fillStyle = "#8d96a8";
      cctx.fillText(r.label, 4, y + 3);
    }

    if (state.mode === "LISTEN") {
      cctx.fillStyle = "#2ee59d";
      const msg = plotW < 220 ? "0 TX — SILENT (LISTEN)" : "NO RF EMISSIONS — SDR SEES NOTHING (LISTEN)";
      cctx.fillText(msg, padX + 8, midY - 10);
      return;
    }

    // Plot session CFO points
    const n = state.cfoHistory.length;
    state.cfoHistory.forEach((pt, idx) => {
      const x = padX + (idx / Math.max(1, n - 1)) * plotW;
      const ppm = state.cfoTrim ? pt.trimPpm : pt.fixedPpm;
      const y = yFromPpm(ppm);

      // Vertical bar from 0
      cctx.beginPath();
      cctx.moveTo(x, midY);
      cctx.lineTo(x, y);
      cctx.strokeStyle = state.cfoTrim ? "rgba(255, 176, 32, 0.45)" : "rgba(255, 77, 26, 0.45)";
      cctx.lineWidth = 2;
      cctx.stroke();

      cctx.beginPath();
      cctx.arc(x, y, 4.2, 0, Math.PI * 2);
      cctx.fillStyle = state.cfoTrim ? "#ffb020" : "#ff4d1a";
      cctx.fill();
    });

    // If fixed crystal, highlight the horizontal fingerprint cluster line an SDR detects
    if (!state.cfoTrim) {
      const fy = yFromPpm(7.4);
      cctx.strokeStyle = "rgba(255, 77, 26, 0.7)";
      cctx.lineWidth = 1.4;
      cctx.strokeRect(padX - 2, fy - 8, plotW + 4, 16);
      cctx.fillStyle = "#ff4d1a";
      const lockMsg = plotW < 210 ? "SDR LOCK (+7.4 ppm)" : "SDR FINGERPRINT LOCK (+7.4 ppm)";
      cctx.fillText(lockMsg, padX + 8, fy - 12);
    } else {
      cctx.fillStyle = "#2ee59d";
      const okMsg = plotW < 210 ? "UNCORRELATED CFO" : "UNCORRELATED PER-SESSION CFO";
      cctx.fillText(okMsg, padX + 8, padY + 11);
    }
  }

  let rafId = null;
  let lastTs = 0;
  let cfoAccumMs = 0;
  let isVisible = !("IntersectionObserver" in window);

  function shouldAnimate() {
    return isVisible && !document.hidden && !reducedMotionQuery.matches;
  }

  function startLoop() {
    if (rafId !== null || !shouldAnimate()) return;
    lastTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function tick(ts) {
    if (!shouldAnimate()) {
      rafId = null;
      return;
    }
    const dtMs = Math.min(50, Math.max(0, ts - lastTs));
    lastTs = ts;
    const stepScale = dtMs / (1000 / 60);

    drawCrowd(stepScale);
    if (state.mode === "COURIER") {
      cfoAccumMs += dtMs;
      if (cfoAccumMs >= 2300) {
        cfoAccumMs = 0;
        pushCfoPoint();
      }
    }
    drawCfo();
    rafId = requestAnimationFrame(tick);
  }

  if ("IntersectionObserver" in window) {
    const simSection = document.getElementById("simulator") || crowdCanvas;
    const obs = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (shouldAnimate()) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 }
    );
    obs.observe(simSection);
  }

  document.addEventListener("visibilitychange", () => {
    if (shouldAnimate()) startLoop();
    else stopLoop();
  });

  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", () => {
      if (shouldAnimate()) startLoop();
      else {
        stopLoop();
        renderOnce();
      }
    });
  }

  initNodes();
  seedCfoHistory();
  updateUI();
  renderOnce();
  startLoop();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!rafId) renderOnce();
    });
  }
})();
