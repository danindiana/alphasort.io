/* alphasort — NDA Protocol Documentation Portal Controller
 * Mintlify-inspired 3-column docs experience powered exclusively by decrypted
 * ASV1 AES-256-GCM vault payloads + in-memory Rust WebAssembly.
 * Strict CSP compatible: zero inline styles, zero innerHTML, zero third-party requests.
 */
(() => {
  "use strict";

  const cfg = window.ALPHASORT_CONFIG || {};
  const vault = window.ALPHASORT_VAULT;
  const pageSlug = (document.body && document.body.getAttribute("data-vertical")) || "mcp-docs";
  const STORAGE_KEY = "alphasort_field_prefs_v1";

  let prefs = { theme: "dark", layNotes: true };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
  } catch (_e) { /* ignore */ }

  const rootEl = document.documentElement;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const layToggleBtn = document.getElementById("layToggleBtn");

  const applyTheme = (theme) => {
    prefs.theme = theme === "light" ? "light" : "dark";
    rootEl.setAttribute("data-theme", prefs.theme);
    if (themeMeta) themeMeta.setAttribute("content", prefs.theme === "light" ? "#f8f6fc" : "#0b090e");
    if (themeToggleBtn) {
      const isL = prefs.theme === "light";
      themeToggleBtn.setAttribute("aria-pressed", String(isL));
      themeToggleBtn.setAttribute("aria-label", isL ? "Switch to dark mode" : "Switch to light mode");
    }
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (_e) { /* ignore */ }
  };
  const applyLayNotes = (enabled) => {
    prefs.layNotes = enabled !== false;
    rootEl.setAttribute("data-lay-notes", prefs.layNotes ? "on" : "off");
    if (layToggleBtn) {
      layToggleBtn.textContent = prefs.layNotes ? "Plain English: On" : "Plain English: Off";
      layToggleBtn.setAttribute("aria-pressed", String(prefs.layNotes));
    }
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (_e) { /* ignore */ }
  };
  applyTheme(prefs.theme);
  applyLayNotes(prefs.layNotes);
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => applyTheme(prefs.theme === "light" ? "dark" : "light"));
  }
  if (layToggleBtn) {
    layToggleBtn.addEventListener("click", () => applyLayNotes(!prefs.layNotes));
  }

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  };
  const clear = (n) => { while (n && n.firstChild) n.removeChild(n.firstChild); };

  // Pure-DOM rich inline text renderer ([label](https://...), `code`, and **bold**, zero innerHTML)
  const appendInlineCode = (parent, text) => {
    const str = String(text || "");
    const re = /`([^`]+)`/g;
    let last = 0;
    let m;
    while ((m = re.exec(str)) !== null) {
      if (m.index > last) parent.appendChild(document.createTextNode(str.slice(last, m.index)));
      parent.appendChild(el("code", "doc-inline-code", m[1]));
      last = m.index + m[0].length;
    }
    if (last < str.length) parent.appendChild(document.createTextNode(str.slice(last)));
  };

  const appendRichText = (parent, text) => {
    const str = String(text || "");
    const re = /(\[[^\]]+\]\(https:\/\/[^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;
    let last = 0;
    let m;
    while ((m = re.exec(str)) !== null) {
      if (m.index > last) {
        parent.appendChild(document.createTextNode(str.slice(last, m.index)));
      }
      const tok = m[0];
      if (tok.startsWith("[") && tok.includes("](https://")) {
        const lm = tok.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/);
        if (lm) {
          const a = el("a", "doc-ext-link");
          a.href = lm[2];
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          appendInlineCode(a, lm[1]);
          parent.appendChild(a);
        } else {
          parent.appendChild(document.createTextNode(tok));
        }
      } else if (tok.startsWith("`") && tok.endsWith("`")) {
        parent.appendChild(el("code", "doc-inline-code", tok.slice(1, -1)));
      } else if (tok.startsWith("**") && tok.endsWith("**")) {
        const strong = el("strong", "");
        appendInlineCode(strong, tok.slice(2, -2));
        parent.appendChild(strong);
      }
      last = m.index + tok.length;
    }
    if (last < str.length) {
      parent.appendChild(document.createTextNode(str.slice(last)));
    }
  };

  const stripRichMarkers = (text) => String(text || "")
    .replace(/\[([^\]]+)\]\(https:\/\/[^)\s]+\)/g, "$1")
    .replace(/[`*]/g, "");

  const formatHexDump = (bytes) => {
    const lines = [];
    for (let i = 0; i < bytes.length; i += 16) {
      const off = i.toString(16).padStart(2, "0");
      const chunk = [];
      for (let j = 0; j < 16 && i + j < bytes.length; j += 1) {
        chunk.push(bytes[i + j].toString(16).padStart(2, "0"));
      }
      lines.push(`0x${off}: ${chunk.join(" ")}`);
    }
    return lines.join("\n");
  };

  // DOM References
  const gateSection = document.getElementById("ndaGateSection");
  const workbench = document.getElementById("ndaWorkbench");
  const topTabsBar = document.getElementById("docTopTabsBar");
  const topTabsWrap = document.getElementById("docTopTabs");
  const sessionInline = document.getElementById("docSessionInline");
  const searchTrigger = document.getElementById("docSearchTrigger");
  const mobileNavBtn = document.getElementById("docMobileNavBtn");
  const brandProduct = document.getElementById("docBrandProduct");
  const versionPill = document.getElementById("docVersionPill");
  const statusPill = document.getElementById("ndaStatusPill");

  const tokenForm = document.getElementById("ndaTokenForm");
  const tokenInput = document.getElementById("ndaTokenInput");
  const tokenVisBtn = document.getElementById("tokenVisBtn");
  const unlockBtn = document.getElementById("ndaUnlockBtn");
  const gateStatus = document.getElementById("ndaGateStatus");
  const gateScopeLinks = document.getElementById("ndaScopeLinks");

  const sidebar = document.getElementById("docSidebar");
  const sidebarNav = document.getElementById("docSidebarNav");
  const sidebarVaults = document.getElementById("docSidebarVaults");
  const watermarkMeta = document.getElementById("docWatermarkMeta");
  const articleBody = document.getElementById("docArticleBody");
  const tocList = document.getElementById("docTocList");
  const legalBox = document.getElementById("docLegalBox");
  const exportBtn = document.getElementById("docExportBtn");
  const printBtn = document.getElementById("docPrintBtn");
  const lockBtn = document.getElementById("lockSessionBtn");

  const searchDialog = document.getElementById("docSearchDialog");
  const searchInput = document.getElementById("docSearchInput");
  const searchCloseBtn = document.getElementById("docSearchCloseBtn");
  const searchResults = document.getElementById("docSearchResults");

  const lightbox = document.getElementById("docLightbox");
  const lbTitle = document.getElementById("docLightboxTitle");
  const lbBody = document.getElementById("docLightboxBody");
  const lbCap = document.getElementById("docLightboxCap");
  const lbCloseBtn = document.getElementById("docLightboxCloseBtn");

  if (tokenVisBtn && tokenInput) {
    tokenVisBtn.addEventListener("click", () => {
      const h = tokenInput.type === "password";
      tokenInput.type = h ? "text" : "password";
      tokenVisBtn.textContent = h ? "Hide" : "Show";
      tokenVisBtn.setAttribute("aria-pressed", String(h));
    });
  }

  if (mobileNavBtn && sidebar) {
    mobileNavBtn.addEventListener("click", () => {
      const open = !sidebar.classList.contains("is-open");
      sidebar.classList.toggle("is-open", open);
      mobileNavBtn.setAttribute("aria-expanded", String(open));
    });
  }

  if (lbCloseBtn && lightbox) lbCloseBtn.addEventListener("click", () => lightbox.close());
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) lightbox.close();
    });
  }
  if (searchCloseBtn && searchDialog) searchCloseBtn.addEventListener("click", () => searchDialog.close());
  if (searchDialog) {
    searchDialog.addEventListener("click", (e) => {
      if (e.target === searchDialog) searchDialog.close();
    });
  }

  const isShowcaseSlug = (s) => s === "protocol" || s === "gateway" || s === "harness" || s === "mcp-docs" || s === "wiki";

  const setGateStatus = (msg, isError, scopes) => {
    if (!gateStatus) return;
    gateStatus.textContent = msg;
    gateStatus.classList.toggle("is-error", Boolean(isError));
    gateStatus.hidden = !msg;
    if (gateScopeLinks) {
      clear(gateScopeLinks);
      if (Array.isArray(scopes) && scopes.length) {
        scopes.filter((s) => s !== pageSlug).forEach((s) => {
          const isPort = s === "portfolio";
          const isSc = isShowcaseSlug(s);
          const a = el("a", "doc-pill", isPort ? "Open Data Room →" : `Open ${s} →`);
          a.href = isPort ? "../verticals/" : isSc ? `../${s}/` : `../verticals/${s}/`;
          gateScopeLinks.appendChild(a);
        });
      }
    }
  };

  let activeBlobUrls = [];
  let visualUrlMap = new Map();
  let visualMetaMap = new Map();
  let keydownHandler = null;
  let scrollHandler = null;
  let hashchangeHandler = null;
  let currentBriefing = null;
  let currentMeta = null;
  let currentWasm = null;
  let activeTabId = "";
  let activePageId = "";

  let activeVizCleanups = [];
  const stopAllViz = () => {
    activeVizCleanups.forEach((fn) => {
      try { fn(); } catch (_e) { /* ignore */ }
    });
    activeVizCleanups = [];
  };

  const cleanup = () => {
    stopAllViz();
    activeBlobUrls.forEach((u) => {
      try { URL.revokeObjectURL(u); } catch (_e) { /* ignore */ }
    });
    activeBlobUrls = [];
    visualUrlMap = new Map();
    visualMetaMap = new Map();
    if (keydownHandler) {
      window.removeEventListener("keydown", keydownHandler);
      keydownHandler = null;
    }
    if (scrollHandler) {
      window.removeEventListener("scroll", scrollHandler);
      scrollHandler = null;
    }
    if (hashchangeHandler) {
      window.removeEventListener("hashchange", hashchangeHandler);
      hashchangeHandler = null;
    }
    currentBriefing = null;
    currentMeta = null;
    currentWasm = null;
  };

  const b64ToBlobUrl = (b64, mime) => {
    const bin = window.atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: mime }));
    activeBlobUrls.push(url);
    return url;
  };

  const openLightbox = (title, caption, url) => {
    if (!lightbox || !lbBody) return;
    if (lbTitle) lbTitle.textContent = title;
    if (lbCap) lbCap.textContent = caption;
    clear(lbBody);
    const img = document.createElement("img");
    img.src = url;
    img.alt = title;
    img.className = "doc-lightbox-img";
    lbBody.appendChild(img);
    if (typeof lightbox.showModal === "function") lightbox.showModal();
  };

  if (lockBtn) {
    lockBtn.addEventListener("click", () => {
      cleanup();
      if (vault) vault.clearSessionToken();
      if (workbench) workbench.hidden = true;
      if (topTabsBar) topTabsBar.hidden = true;
      if (searchTrigger) searchTrigger.hidden = true;
      if (gateSection) gateSection.hidden = false;
      if (brandProduct) brandProduct.textContent = "Protocol Documentation Vault";
      if (versionPill) versionPill.textContent = "NDA Vault";
      if (statusPill) {
        statusPill.textContent = "NDA Token Required";
        statusPill.className = "doc-pill doc-pill-lock";
      }
      if (articleBody) clear(articleBody);
      if (sidebarNav) clear(sidebarNav);
      if (sidebarVaults) clear(sidebarVaults);
      if (topTabsWrap) clear(topTabsWrap);
      if (tocList) clear(tocList);
      if (watermarkMeta) clear(watermarkMeta);
      if (sessionInline) clear(sessionInline);
      if (legalBox) clear(legalBox);
      if (searchResults) clear(searchResults);
      if (lbBody) clear(lbBody);
      if (searchDialog && searchDialog.open) searchDialog.close();
      if (lightbox && lightbox.open) lightbox.close();
      if (searchInput) searchInput.value = "";
      document.title = "MCP & Agent Protocol Documentation — alphasort NDA Vault";
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (_e) { /* ignore */ }
      if (tokenInput) { tokenInput.value = ""; tokenInput.focus(); }
      setGateStatus("Documentation vault session locked and decrypted memory purged.", false);
    });
  }

  // Renderers for Mintlify-style documentation blocks
  const renderCodeTabs = (tabs) => {
    const wrap = el("div", "doc-code-group");
    const head = el("div", "doc-code-head");
    const tablist = el("div", "doc-code-tablist");
    tablist.setAttribute("role", "tablist");
    const metaRight = el("div", "doc-code-meta");
    const fileLabel = el("span", "doc-code-file", "");
    const copyBtn = el("button", "doc-copy-btn", "Copy");
    copyBtn.type = "button";
    metaRight.appendChild(fileLabel);
    metaRight.appendChild(copyBtn);
    head.appendChild(tablist);
    head.appendChild(metaRight);
    wrap.appendChild(head);

    const pre = el("pre", "doc-code-pre");
    const codeEl = document.createElement("code");
    pre.appendChild(codeEl);
    wrap.appendChild(pre);

    let activeIdx = 0;
    const selectTab = (idx) => {
      activeIdx = idx;
      const item = tabs[idx] || tabs[0];
      codeEl.textContent = item ? item.code : "";
      fileLabel.textContent = (item && item.filename) || "";
      Array.from(tablist.children).forEach((b, i) => {
        b.classList.toggle("is-active", i === idx);
        b.setAttribute("aria-selected", String(i === idx));
      });
    };

    tabs.forEach((t, idx) => {
      const b = el("button", "doc-code-tab", t.label || t.lang || "Code");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => selectTab(idx));
      tablist.appendChild(b);
    });

    copyBtn.addEventListener("click", async () => {
      const item = tabs[activeIdx];
      if (!item) return;
      try {
        await navigator.clipboard.writeText(item.code);
        copyBtn.textContent = "Copied ✓";
        window.setTimeout(() => { copyBtn.textContent = "Copy"; }, 1600);
      } catch (_e) {
        copyBtn.textContent = "Select & Copy";
      }
    });

    selectTab(0);
    return wrap;
  };

  const renderByteMap = (blk) => {
    const box = el("div", "doc-bytemap");
    const head = el("div", "doc-bytemap-head");
    head.appendChild(el("div", "doc-bytemap-title", blk.title || "Wire Layout"));
    if (blk.subtitle) head.appendChild(el("p", "doc-bytemap-sub", blk.subtitle));
    box.appendChild(head);

    const grid = el("div", "doc-bytemap-grid");
    const detail = el("div", "doc-bytemap-detail");
    const fields = blk.fields || [];

    const selectField = (idx) => {
      const f = fields[idx];
      if (!f) return;
      clear(detail);
      detail.appendChild(el("strong", "", `Bytes ${f.offset} (${f.size}) · ${f.name}: `));
      detail.appendChild(document.createTextNode(f.desc || ""));
      Array.from(grid.children).forEach((c, i) => c.classList.toggle("is-selected", i === idx));
    };

    fields.forEach((f, idx) => {
      const span = [1, 2, 4, 8].includes(f.span) ? f.span : 2;
      const role = f.color_role || "purple";
      const btn = el("button", `bm-cell bm-span-${span} bm-role-${role}`);
      btn.type = "button";
      btn.appendChild(el("span", "bm-off", `B${f.offset}`));
      btn.appendChild(el("span", "bm-name", f.name));
      btn.appendChild(el("span", "bm-size", f.size));
      btn.addEventListener("click", () => selectField(idx));
      grid.appendChild(btn);
    });

    box.appendChild(grid);
    box.appendChild(detail);
    if (fields.length) selectField(0);
    return box;
  };

  const renderBenchExplorer = (blk) => {
    const box = el("div", "doc-bench-exp");
    const datasets = Array.isArray(blk.datasets) ? blk.datasets : [];
    if (!datasets.length) return box;

    const seriesA = blk.series_a_label || "Series A";
    const seriesB = blk.series_b_label || "Series B";
    const seriesAShort = blk.series_a_short || "A";
    const seriesBShort = blk.series_b_short || "B";
    let dsIdx = 0;
    let useLog = Boolean(datasets[0].default_log);
    let cardMode = "both"; // "both" | "a" | "b"

    const head = el("div", "doc-bench-head");
    const titleWrap = el("div", "");
    titleWrap.appendChild(el("div", "doc-bench-title", blk.title || "Interactive Silicon Benchmark Explorer"));
    if (blk.subtitle) titleWrap.appendChild(el("div", "doc-bench-sub", blk.subtitle));
    head.appendChild(titleWrap);
    if (blk.badge) head.appendChild(el("span", "doc-pill doc-pill-accent", blk.badge));
    box.appendChild(head);

    const ctrlBar = el("div", "doc-bench-controls");
    const tabGroup = el("div", "doc-bench-group");
    const tabBtns = datasets.map((d, i) => {
      const b = el("button", i === 0 ? "doc-preset-btn is-active" : "doc-preset-btn", d.label);
      b.type = "button";
      b.setAttribute("data-bench-ds", String(i));
      b.addEventListener("click", () => {
        dsIdx = i;
        useLog = Boolean(d.default_log);
        scaleBtn.textContent = useLog ? "Scale: Log10" : "Scale: Linear";
        tabBtns.forEach((x, xi) => x.classList.toggle("is-active", xi === i));
        draw();
      });
      tabGroup.appendChild(b);
      return b;
    });
    ctrlBar.appendChild(tabGroup);

    const rightGroup = el("div", "doc-bench-group");
    const scaleBtn = el("button", "doc-preset-btn", useLog ? "Scale: Log10" : "Scale: Linear");
    scaleBtn.type = "button";
    scaleBtn.addEventListener("click", () => {
      useLog = !useLog;
      scaleBtn.textContent = useLog ? "Scale: Log10" : "Scale: Linear";
      draw();
    });
    rightGroup.appendChild(scaleBtn);

    const cardBtn = el("button", "doc-preset-btn", `Compare: ${seriesAShort} + ${seriesBShort}`);
    cardBtn.type = "button";
    cardBtn.addEventListener("click", () => {
      cardMode = cardMode === "both" ? "a" : cardMode === "a" ? "b" : "both";
      cardBtn.textContent = cardMode === "both" ? `Compare: ${seriesAShort} + ${seriesBShort}` : cardMode === "a" ? `Only: ${seriesAShort}` : `Only: ${seriesBShort}`;
      draw();
    });
    rightGroup.appendChild(cardBtn);

    const csvBtn = el("button", "doc-preset-btn", "Export CSV");
    csvBtn.type = "button";
    csvBtn.addEventListener("click", () => {
      const ds = datasets[dsIdx];
      const rows = [["Dataset", "Benchmark", seriesAShort, seriesBShort, "Unit", "Note"]];
      (ds.rows || []).forEach((r) => {
        rows.push([ds.label, r.name, String(r.a ?? ""), String(r.b ?? ""), ds.unit || "", r.note || ""]);
      });
      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = blk.csv_filename || "alphasort-benchmarks.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    rightGroup.appendChild(csvBtn);
    ctrlBar.appendChild(rightGroup);
    box.appendChild(ctrlBar);

    const canvas = document.createElement("canvas");
    canvas.className = "doc-bench-canvas";
    canvas.width = 920;
    canvas.height = 330;
    canvas.setAttribute("aria-label", "Interactive hardware benchmark chart");
    box.appendChild(canvas);

    const footNote = el("div", "doc-bench-note", "");
    box.appendChild(footNote);

    const draw = () => {
      if (!canvas.isConnected) return;
      const ds = datasets[dsIdx];
      const items = ds.rows || [];
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(540, Math.round(rect.width || 860));
      const rowH = 44;
      const padTop = 34;
      const padBot = 26;
      const padLeft = 215;
      const padRight = 110;
      const h = Math.max(240, padTop + items.length * rowH + padBot);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cs = getComputedStyle(document.documentElement);
      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      const bg = cs.getPropertyValue("--doc-bg-code").trim() || (isLight ? "#f4f0fa" : "#0e0a14");
      const txtCol = cs.getPropertyValue("--doc-text-main").trim() || (isLight ? "#181022" : "#f3f0f7");
      const mutCol = cs.getPropertyValue("--doc-text-muted").trim() || (isLight ? "#6c607d" : "#9c93a6");
      const c1 = cs.getPropertyValue("--doc-purple-glow").trim() || "#a855f7";
      const c2 = cs.getPropertyValue("--doc-teal").trim() || "#38bdf8";

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      let maxVal = 1;
      items.forEach((r) => {
        if (cardMode !== "b" && typeof r.a === "number") maxVal = Math.max(maxVal, r.a);
        if (cardMode !== "a" && typeof r.b === "number") maxVal = Math.max(maxVal, r.b);
      });
      const chartW = Math.max(120, w - padLeft - padRight);
      const mapX = (v) => {
        if (!v || v <= 0) return 0;
        if (useLog) return (Math.log10(1 + v) / Math.log10(1 + maxVal)) * chartW;
        return (v / maxVal) * chartW;
      };

      ctx.font = "600 11px JetBrains Mono, monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = mutCol;
      ctx.fillText(`${ds.label} (${ds.unit || ""}) · ${ds.direction || ""} · ${useLog ? "Log10" : "Linear"}`, 14, 20);

      ctx.fillStyle = c1;
      ctx.fillRect(w - 220, 11, 10, 10);
      ctx.fillStyle = txtCol;
      ctx.fillText(seriesA, w - 205, 20);
      ctx.fillStyle = c2;
      ctx.fillRect(w - 115, 11, 10, 10);
      ctx.fillStyle = txtCol;
      ctx.fillText(seriesB, w - 100, 20);

      ctx.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.07)";
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g += 1) {
        const gx = padLeft + (chartW * g) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, padTop - 4);
        ctx.lineTo(gx, h - padBot);
        ctx.stroke();
      }

      items.forEach((r, idx) => {
        const y0 = padTop + idx * rowH;
        ctx.font = "600 11.5px Space Grotesk, system-ui, sans-serif";
        ctx.fillStyle = txtCol;
        ctx.textAlign = "right";
        const lbl = r.name.length > 26 ? `${r.name.slice(0, 25)}…` : r.name;
        ctx.fillText(lbl, padLeft - 12, y0 + 18);
        if (r.note) {
          ctx.font = "500 9.5px JetBrains Mono, monospace";
          ctx.fillStyle = mutCol;
          ctx.fillText(r.note.slice(0, 28), padLeft - 12, y0 + 31);
        }

        const show1 = cardMode !== "b" && typeof r.a === "number" && r.a > 0;
        const show2 = cardMode !== "a" && typeof r.b === "number" && r.b > 0;
        const barH = (show1 && show2) ? 13 : 20;

        ctx.textAlign = "left";
        ctx.font = "600 10.5px JetBrains Mono, monospace";
        if (show1) {
          const bw = Math.max(4, mapX(r.a));
          ctx.fillStyle = c1;
          ctx.fillRect(padLeft, y0 + 5, bw, barH);
          ctx.fillStyle = txtCol;
          ctx.fillText(`${r.a.toLocaleString("en-US")} ${ds.unit || ""}`, padLeft + bw + 6, y0 + 5 + barH - 2);
        }
        if (show2) {
          const bw = Math.max(4, mapX(r.b));
          const by = show1 ? y0 + 21 : y0 + 8;
          ctx.fillStyle = c2;
          ctx.fillRect(padLeft, by, bw, barH);
          ctx.fillStyle = mutCol;
          ctx.fillText(`${r.b.toLocaleString("en-US")} ${ds.unit || ""}`, padLeft + bw + 6, by + barH - 2);
        }
      });

      footNote.textContent = blk.foot_suffix ? `${ds.summary || ""} — ${blk.foot_suffix}` : (ds.summary || "");
    };

    window.requestAnimationFrame(draw);
    window.addEventListener("alphasort:scheme-changed", draw);
    window.addEventListener("resize", draw);
    return box;
  };

  const renderWasmViz = (blk, wasm) => {
    const box = el("div", "doc-wasm-viz");
    if (!wasm || typeof wasm.viz_init !== "function") {
      box.appendChild(el("p", "doc-sandbox-note", "Interactive WebAssembly module unavailable."));
      return box;
    }
    const scene = Number(blk.scene || 0);
    let mode = Number(blk.default_mode || 0);
    const lbl = blk.labels || {};
    const modes = Array.isArray(blk.modes) ? blk.modes : [];

    const head = el("div", "doc-viz-head");
    const hText = el("div", "");
    hText.appendChild(el("h4", "doc-viz-title", blk.title || "Interactive WebAssembly Simulation"));
    if (blk.subtitle) hText.appendChild(el("p", "doc-viz-sub", blk.subtitle));
    head.appendChild(hText);
    head.appendChild(el("span", "doc-pill", blk.badge || "Live Rust WASM · 60 FPS"));
    box.appendChild(head);

    const modeRow = el("div", "doc-viz-modes");
    const modeBtns = [];
    modes.forEach((m) => {
      const b = el("button", m.id === mode ? "doc-preset-btn is-active" : "doc-preset-btn", m.label);
      b.type = "button";
      b.addEventListener("click", () => {
        mode = Number(m.id || 0);
        wasm.viz_init(scene, mode);
        modeBtns.forEach((x) => x.btn.classList.toggle("is-active", x.id === mode));
      });
      modeBtns.push({ id: Number(m.id || 0), btn: b });
      modeRow.appendChild(b);
    });
    box.appendChild(modeRow);

    const cWrap = el("div", "doc-viz-canvas-wrap");
    const canvas = document.createElement("canvas");
    canvas.className = scene === 1 ? "doc-viz-canvas is-tall" : "doc-viz-canvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", blk.title || "Interactive WebAssembly diagram");
    cWrap.appendChild(canvas);
    box.appendChild(cWrap);

    const bar = el("div", "doc-viz-bar");
    const acts = el("div", "doc-viz-actions");
    const trigBtn = el("button", "doc-btn doc-btn-primary doc-btn-sm", blk.trigger_label || "Trigger Burst");
    trigBtn.type = "button";
    trigBtn.addEventListener("click", () => wasm.viz_trigger(1));
    acts.appendChild(trigBtn);

    let paused = false;
    const pauseBtn = el("button", "doc-btn doc-btn-secondary doc-btn-sm", "Pause");
    pauseBtn.type = "button";
    pauseBtn.addEventListener("click", () => {
      paused = !paused;
      pauseBtn.textContent = paused ? "Resume" : "Pause";
    });
    acts.appendChild(pauseBtn);

    const resetBtn = el("button", "doc-btn doc-btn-secondary doc-btn-sm", "Reset");
    resetBtn.type = "button";
    resetBtn.addEventListener("click", () => wasm.viz_init(scene, mode));
    acts.appendChild(resetBtn);
    bar.appendChild(acts);

    const slWrap = el("label", "doc-viz-slider");
    const slTxt = el("span", "", `${blk.slider_label || "Skew / Load"}: 65%`);
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "15";
    slider.max = "95";
    slider.value = "65";
    slider.addEventListener("input", () => {
      const v = Number(slider.value) / 100;
      slTxt.textContent = `${blk.slider_label || "Skew / Load"}: ${slider.value}%`;
      wasm.viz_set_param(v);
    });
    slWrap.appendChild(slTxt);
    slWrap.appendChild(slider);
    bar.appendChild(slWrap);
    box.appendChild(bar);

    const kpiRow = el("div", "doc-viz-kpis");
    const kpiDefs = Array.isArray(blk.kpis) && blk.kpis.length === 4
      ? blk.kpis
      : ["Metric 1", "Metric 2", "Metric 3", "Metric 4"];
    const kpiVals = kpiDefs.map((kLbl) => {
      const card = el("div", "doc-viz-kpi");
      const vEl = el("div", "doc-viz-kpi-val", "0");
      card.appendChild(vEl);
      card.appendChild(el("div", "doc-viz-kpi-lbl", kLbl));
      kpiRow.appendChild(card);
      return vEl;
    });
    box.appendChild(kpiRow);

    wasm.viz_init(scene, mode);
    wasm.viz_set_param(0.65);

    const ctx = canvas.getContext("2d");
    let rafId = 0;
    let alive = true;
    let lastTs = performance.now();

    const drawNode = (x, y, r, stroke, fill, title, sub) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, x, sub ? y - 5 : y);
      if (sub) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "500 9px ui-monospace, monospace";
        ctx.fillText(sub, x, y + 9);
      }
      ctx.restore();
    };

    const drawWire = (x1, y1, x2, y2, color, dashed, width = 2) => {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      if (dashed) ctx.setLineDash([5, 5]);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    const drawOrb = (x, y, rad, color, tag) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, rad + 5, 0, Math.PI * 2);
      ctx.fillStyle = `${color}33`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      if (tag) {
        ctx.fillStyle = "#f8fafc";
        ctx.font = "700 9px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(tag, x, y - rad - 6);
      }
      ctx.restore();
    };

    const frame = (now) => {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!paused) wasm.viz_step(dt);

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = Math.max(320, canvas.clientWidth || 720);
      const cssH = canvas.clientHeight || (scene === 1 ? 370 : 310);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Obsidian grid backdrop
      ctx.fillStyle = "#070b14";
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.strokeStyle = "rgba(148,163,184,0.07)";
      ctx.lineWidth = 1;
      for (let gx = 24; gx < cssW; gx += 32) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, cssH); ctx.stroke();
      }
      for (let gy = 24; gy < cssH; gy += 32) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(cssW, gy); ctx.stroke();
      }

      const mem = wasm.memory.buffer;
      const P = new Float32Array(mem, wasm.viz_particles_ptr(), wasm.viz_particles_len());
      const M = new Float32Array(mem, wasm.viz_metrics_ptr(), wasm.viz_metrics_len());
      const simT = M[2];
      const commits = Math.round(M[3]);
      const vetoes = Math.round(M[4]);
      const leaks = Math.round(M[5]);
      const ctrlPkts = Math.round(M[6]);
      const caught = Math.round(M[7]);
      const qDepth = Math.round(M[8]);
      const holdOn = M[9] > 0.5;
      const flashLeak = M[10];
      const flashVeto = M[11];
      const mcastPh = M[12];
      const qLegKb = M[13];
      const qOptKb = M[14];

      if (scene === 0) {
        // Scene 0: 4-Node Causal Race Diamond
        const n0 = [cssW * 0.12, cssH * 0.50];
        const n1 = [cssW * 0.46, cssH * 0.24];
        const n2 = [cssW * 0.46, cssH * 0.76];
        const n3 = [cssW * 0.84, cssH * 0.50];

        // Control mesh chatter links (bright in full-mesh mode 2, dim in sparse mode 3)
        const meshCol = mode === 2 ? "rgba(167,139,250,0.52)" : (mode === 3 ? "rgba(148,163,184,0.12)" : "rgba(167,139,250,0.22)");
        drawWire(n1[0], n1[1], n2[0], n2[1], meshCol, true, 1.5);
        drawWire(n0[0], n0[1], n3[0], n3[1], meshCol, true, 1.5);
        // Active data wires
        drawWire(n0[0], n0[1], n1[0], n1[1], "rgba(56,189,248,0.55)", false, 2.5);
        drawWire(n1[0], n1[1], n3[0], n3[1], "rgba(56,189,248,0.55)", false, 2.5);
        drawWire(n0[0], n0[1], n2[0], n2[1], "rgba(245,158,11,0.55)", false, 2.5);
        drawWire(n2[0], n2[1], n3[0], n3[1], "rgba(245,158,11,0.55)", false, 2.5);

        // Decision core guard halo
        if (holdOn || flashVeto > 0.05 || flashLeak > 0.05) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(n3[0], n3[1], 42 + Math.sin(simT * 8) * 3, 0, Math.PI * 2);
          ctx.strokeStyle = flashLeak > 0.1
            ? `rgba(248,113,113,${0.4 + flashLeak * 0.6})`
            : (flashVeto > 0.1 ? `rgba(52,211,153,${0.4 + flashVeto * 0.6})` : "rgba(167,139,250,0.75)");
          ctx.lineWidth = 3;
          ctx.setLineDash(holdOn ? [6, 4] : []);
          ctx.stroke();
          ctx.restore();
        }

        // Particles
        for (let i = 0; i < P.length; i += 8) {
          const st = P[i + 3];
          if (st === 0) continue;
          const kind = P[i + 2];
          const lane = P[i + 1];
          const pr = P[i + 4];
          let px = n0[0], py = n0[1];
          if (lane === 0) {
            if (pr < 0.5) { const u = pr * 2; px = n0[0] + (n1[0] - n0[0]) * u; py = n0[1] + (n1[1] - n0[1]) * u; }
            else { const u = (pr - 0.5) * 2; px = n1[0] + (n3[0] - n1[0]) * u; py = n1[1] + (n3[1] - n1[1]) * u; }
          } else if (lane === 1) {
            if (pr < 0.5) { const u = pr * 2; px = n0[0] + (n2[0] - n0[0]) * u; py = n0[1] + (n2[1] - n0[1]) * u; }
            else { const u = (pr - 0.5) * 2; px = n2[0] + (n3[0] - n2[0]) * u; py = n2[1] + (n3[1] - n2[1]) * u; }
          } else if (lane === 2) {
            px = n2[0] + (n3[0] - n2[0]) * pr; py = n2[1] + (n3[1] - n2[1]) * pr;
          } else if (lane === 3) {
            px = n1[0] + (n2[0] - n1[0]) * pr; py = n1[1] + (n2[1] - n1[1]) * pr;
          } else {
            px = n0[0] + (n3[0] - n0[0]) * pr; py = n0[1] + (n3[1] - n0[1]) * pr;
          }
          if (st === 2) { px = n3[0] - 46; py = n3[1] - 18; }
          const col = st === 5 ? "#f87171" : (kind === 1 ? "#38bdf8" : (kind === 2 ? "#f59e0b" : (kind === 4 ? "#f472b6" : "#a78bfa")));
          const tag = st === 2 ? (lbl.holdTag || "HOLD") : (kind === 1 ? (lbl.goTag || "GO") : (kind === 2 ? (lbl.stopTag || "VETO") : (kind === 4 ? (lbl.localTag || "LOCAL") : "")));
          drawOrb(px, py, kind === 3 ? 4 : 6.5, col, tag);
        }

        drawNode(n0[0], n0[1], 24, "#94a3b8", "#0f172a", lbl.n0 || "SRC", lbl.n0Sub || "Stimulus");
        drawNode(n1[0], n1[1], 24, "#38bdf8", "#0c2438", lbl.n1 || "FAST", lbl.n1Sub || "Excitatory");
        drawNode(n2[0], n2[1], 24, "#f59e0b", "#2a1e0b", lbl.n2 || "GUARD", lbl.n2Sub || "Inhibitory");
        drawNode(n3[0], n3[1], 28, flashLeak > 0.1 ? "#f87171" : (flashVeto > 0.1 ? "#34d399" : "#a78bfa"), "#16112b", lbl.n3 || "CORE", holdOn ? (lbl.holdSub || "HELD") : (lbl.n3Sub || "Gate"));

        // Status pill top-right
        ctx.fillStyle = flashLeak > 0.1 ? "#f87171" : (flashVeto > 0.1 ? "#34d399" : "#cbd5e1");
        ctx.font = "700 11px ui-monospace, monospace";
        ctx.textAlign = "right";
        ctx.fillText(
          flashLeak > 0.1 ? (lbl.leakBanner || "ORDERING VIOLATION") : (flashVeto > 0.1 ? (lbl.vetoBanner || "PREEMPTED · 0 LEAKS") : (lbl.idleBanner || "LIVE SIMULATION")),
          cssW - 14, 22
        );

        kpiVals[0].textContent = String(vetoes);
        kpiVals[0].className = "doc-viz-kpi-val is-good";
        kpiVals[1].textContent = String(leaks);
        kpiVals[1].className = leaks > 0 ? "doc-viz-kpi-val is-bad" : "doc-viz-kpi-val is-good";
        kpiVals[2].textContent = String(ctrlPkts);
        kpiVals[2].className = "doc-viz-kpi-val is-cyan";
        kpiVals[3].textContent = holdOn ? (lbl.holdTag || "HOLDING") : (leaks === 0 ? "SOUND" : "UNSOUND");
        kpiVals[3].className = leaks > 0 ? "doc-viz-kpi-val is-bad" : "doc-viz-kpi-val is-good";
      } else if (scene === 1) {
        // Scene 1: Split-Plane Dual-Channel + Quarantine Ring + 12x10 Tile Grid
        const topH = cssH * 0.56;
        const xL = cssW * 0.12, xR = cssW * 0.84;
        const yA = topH * 0.34, yB = topH * 0.74;

        ctx.fillStyle = "#94a3b8";
        ctx.font = "700 10px ui-monospace, monospace";
        ctx.textAlign = "left";
        ctx.fillText(lbl.planeA || "PLANE A · DATA CHANNEL", xL, yA - 18);
        ctx.fillText(lbl.planeB || "PLANE B · FAST CONTROL CHANNEL (5x)", xL, yB - 18);

        drawWire(xL, yA, xR, yA, "rgba(56,189,248,0.55)", false, 3);
        drawWire(xL, yB, xR, yB, "rgba(167,139,250,0.65)", true, 3);

        // Quarantine ring box on Plane B near receiver
        const qx = xR - 92, qy = yB - 16;
        ctx.save();
        ctx.strokeStyle = mode === 0 ? "rgba(248,113,113,0.45)" : (qDepth > 0 ? "#f59e0b" : "rgba(245,158,11,0.45)");
        ctx.fillStyle = mode === 0 ? "rgba(239,68,68,0.08)" : "rgba(245,158,11,0.10)";
        ctx.lineWidth = 1.8;
        ctx.fillRect(qx, qy, 74, 32);
        ctx.strokeRect(qx, qy, 74, 32);
        ctx.fillStyle = mode === 0 ? "#f87171" : "#fbbf24";
        ctx.font = "700 9px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(mode === 0 ? "BYPASSED" : `${lbl.ringTag || "HOLD"} [${qDepth}]`, qx + 37, qy + 19);
        ctx.restore();

        for (let i = 0; i < P.length; i += 8) {
          const st = P[i + 3];
          if (st === 0) continue;
          const kind = P[i + 2];
          const lane = P[i + 1];
          const pr = P[i + 4];
          const seq = Math.round(P[i + 6]);
          let px = xL + (xR - xL) * pr;
          let py = lane === 0 ? yA : yB;
          if (st === 2) { px = qx + 37; py = yB; }
          const col = st === 5 ? "#f87171" : (kind === 1 ? "#38bdf8" : "#a78bfa");
          drawOrb(px, py, 6, col, kind === 1 ? `EV#${seq}` : `CTRL#${seq}`);
        }

        drawNode(xL, (yA + yB) * 0.5, 24, "#38bdf8", "#0f172a", lbl.tx || "TX", lbl.txSub || "Tile");
        drawNode(xR, (yA + yB) * 0.5, 26, flashLeak > 0.1 ? "#f87171" : (flashVeto > 0.1 ? "#34d399" : "#a78bfa"), "#16112b", lbl.rx || "RX", lbl.rxSub || "Tile");

        // Bottom half: 12x10 (120-tile) 2D Hardware Multicast Grid
        const gridTop = topH + 14;
        const gridH = cssH - gridTop - 14;
        const cols = 12, rows = 10;
        const cellW = Math.min(28, (cssW - 220) / cols);
        const cellH = Math.min(13, gridH / rows);
        const gx0 = 18;
        ctx.fillStyle = "#94a3b8";
        ctx.font = "700 10px ui-monospace, monospace";
        ctx.textAlign = "left";
        ctx.fillText(lbl.meshTitle || "12x10 PHYSICAL TILE GRID · 2D MULTICAST RECTANGLES", gx0, gridTop - 3);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = gx0 + c * (cellW + 2);
            const y = gridTop + 4 + r * (cellH + 2);
            const isCtrl = (r === 0 && c === 0);
            const isDram = (r === 5);
            const isLearn = (r === 1 && c >= 1 && c <= 4);
            let fill = "rgba(30,41,59,0.75)";
            if (isCtrl) fill = "#a78bfa";
            else if (isDram) fill = "rgba(148,163,184,0.22)";
            else if (isLearn) fill = `rgba(52,211,153,${0.45 + 0.4 * Math.abs(Math.sin(simT * 4 + c))})`;
            else if (mode === 2 && mcastPh > 0.05) fill = `rgba(56,189,248,${0.22 + 0.55 * mcastPh})`;
            ctx.fillStyle = fill;
            ctx.fillRect(x, y, cellW, cellH);
          }
        }
        // Highlight 3 multicast rectangles when mode === 2
        if (mode === 2) {
          const strokeA = `rgba(0,229,255,${0.45 + 0.5 * mcastPh})`;
          ctx.strokeStyle = strokeA;
          ctx.lineWidth = 1.6;
          const rw = cellW + 2, rh = cellH + 2;
          ctx.strokeRect(gx0 + rw - 1, gridTop + 3, 11 * rw, rh);
          ctx.strokeRect(gx0 - 1, gridTop + 3 + rh, 12 * rw, 4 * rh);
          ctx.strokeRect(gx0 - 1, gridTop + 3 + 6 * rh, 12 * rw, 4 * rh);
        }

        // Right-side legend box
        const lx = gx0 + cols * (cellW + 2) + 18;
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 10px ui-monospace, monospace";
        ctx.fillText(lbl.leg1 || "Purple: Coordinator (0,0)", lx, gridTop + 16);
        ctx.fillStyle = "#34d399";
        ctx.fillText(lbl.leg2 || "Emerald: 5-Core Plasticity", lx, gridTop + 34);
        ctx.fillStyle = "#38bdf8";
        ctx.fillText(mode === 2 ? (lbl.leg3On || "Cyan: 3x 2D HW Multicast") : (lbl.leg3Off || "Unicast Control Mesh"), lx, gridTop + 52);
        ctx.fillStyle = "#fbbf24";
        ctx.fillText(lbl.leg4 || "Supervisor: 480 B · 27.1 C", lx, gridTop + 70);

        kpiVals[0].textContent = String(caught);
        kpiVals[0].className = "doc-viz-kpi-val is-good";
        kpiVals[1].textContent = String(leaks);
        kpiVals[1].className = leaks > 0 ? "doc-viz-kpi-val is-bad" : "doc-viz-kpi-val is-good";
        kpiVals[2].textContent = String(ctrlPkts);
        kpiVals[2].className = "doc-viz-kpi-val is-cyan";
        kpiVals[3].textContent = mode === 2 ? "-73.3%" : (mode === 1 ? "SAFE" : "RACE!");
        kpiVals[3].className = mode === 0 ? "doc-viz-kpi-val is-bad" : "doc-viz-kpi-val is-good";
      } else {
        // Scene 2: Dual-Lane Comparison (Legacy Top vs Deterministic Zero-Copy Bottom)
        const xL = cssW * 0.12, xR = cssW * 0.84;
        const yTop = cssH * 0.28, yBot = cssH * 0.72;

        ctx.fillStyle = "#f87171";
        ctx.font = "700 10.5px ui-monospace, monospace";
        ctx.textAlign = "left";
        ctx.fillText(lbl.topLane || "LEGACY UNORDERED HTTP / TCP STACK", xL, yTop - 28);
        ctx.fillStyle = "#34d399";
        ctx.fillText(lbl.botLane || "ZERO-COPY DETERMINISTIC WIRE + CAUSAL GATE", xL, yBot - 28);

        drawWire(xL, yTop, xR, yTop, "rgba(248,113,113,0.45)", true, 3);
        drawWire(xL, yBot, xR, yBot, "rgba(52,211,153,0.55)", false, 3);
        if (mode === 1) {
          drawWire(cssW * 0.48, yBot + 42, xR, yBot, "rgba(245,158,11,0.65)", true, 2);
          drawNode(cssW * 0.48, yBot + 42, 16, "#f59e0b", "#2a1e0b", "CRITIC", "");
        }

        for (let i = 0; i < P.length; i += 8) {
          const st = P[i + 3];
          if (st === 0) continue;
          const kind = P[i + 2];
          const lane = P[i + 1];
          const pr = P[i + 4];
          let px = xL + (xR - xL) * pr;
          let py = lane === 0 ? yTop : yBot;
          if (lane === 2 && mode === 1) {
            px = cssW * 0.48 + (xR - cssW * 0.48) * pr;
            py = (yBot + 42) + (yBot - (yBot + 42)) * pr;
          }
          if (st === 2) { px = xR - 44; py = yBot; }
          const col = kind === 5 ? "#f87171" : (kind === 2 ? "#f59e0b" : (kind === 6 ? "#00e5ff" : "#34d399"));
          const tag = kind === 5 ? (mode === 0 ? "BASE64" : (mode === 1 ? "ROGUE" : "BURST"))
            : (kind === 6 ? (mode === 0 ? "248B REF" : "CREDITED") : (kind === 2 ? "VETO" : "CALL"));
          drawOrb(px, py, kind === 5 ? 8 : 6, col, tag);
        }

        drawNode(xL, yTop, 22, "#f87171", "#2b1218", "SRC", "HTTP");
        drawNode(xR, yTop, 24, flashLeak > 0.1 ? "#f87171" : "#94a3b8", "#2b1218", "DST", mode === 2 ? `${Math.round(qLegKb)}KB` : "HOST");
        drawNode(xL, yBot, 22, "#34d399", "#0c2821", "SRC", "WIRE");
        drawNode(xR, yBot, 24, flashVeto > 0.1 ? "#34d399" : "#38bdf8", "#0c2438", "GATE", mode === 2 ? `${Math.round(qOptKb)}KB` : "MEM");

        // Incast queue bars when mode === 2
        if (mode === 2) {
          const bx = cssW * 0.34, bw = cssW * 0.32;
          ctx.fillStyle = "rgba(248,113,113,0.22)";
          ctx.fillRect(bx, yTop + 14, bw, 10);
          ctx.fillStyle = "#f87171";
          ctx.fillRect(bx, yTop + 14, bw * Math.min(1, qLegKb / 420), 10);
          ctx.fillStyle = "rgba(52,211,153,0.22)";
          ctx.fillRect(bx, yBot + 14, bw, 10);
          ctx.fillStyle = "#34d399";
          ctx.fillRect(bx, yBot + 14, bw * Math.min(1, qOptKb / 420), 10);
        }

        kpiVals[0].textContent = mode === 0 ? "1,410x" : (mode === 1 ? String(vetoes) : `${qOptKb.toFixed(1)} KB`);
        kpiVals[0].className = "doc-viz-kpi-val is-good";
        kpiVals[1].textContent = mode === 0 ? "248 B" : (mode === 1 ? String(leaks) : `${Math.round(qLegKb)} KB`);
        kpiVals[1].className = mode === 0 ? "doc-viz-kpi-val is-cyan" : "doc-viz-kpi-val is-bad";
        kpiVals[2].textContent = mode === 0 ? "349.6 KB" : (mode === 1 ? "0" : "0 PFC");
        kpiVals[2].className = mode === 0 ? "doc-viz-kpi-val is-bad" : "doc-viz-kpi-val is-good";
        kpiVals[3].textContent = String(commits + vetoes);
        kpiVals[3].className = "doc-viz-kpi-val";
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    activeVizCleanups.push(() => {
      alive = false;
      if (rafId) window.cancelAnimationFrame(rafId);
    });
    return box;
  };

  const renderLiveWireSandbox = (briefing, wasm) => {
    const box = el("div", "doc-sandbox");
    const sb = briefing.sandbox || {};
    const presets = sb.presets || [];
    const decMap = sb.decisions || {};

    const presetRow = el("div", "doc-sandbox-presets");
    const noteEl = el("p", "doc-sandbox-note", "Select a preset to execute live inside the decrypted Rust WebAssembly gate.");
    const grid = el("div", "doc-sandbox-grid");

    const legPane = el("div", "doc-sandbox-pane");
    const legHead = el("div", "doc-sandbox-pane-head");
    legHead.appendChild(el("span", "", "Stock Streamable HTTP"));
    const legBadge = el("span", "doc-pill doc-pill-lock", "IDLE");
    legHead.appendChild(legBadge);
    const legPre = el("pre", "doc-sandbox-pre", "// Click any preset above");
    legPane.appendChild(legHead);
    legPane.appendChild(legPre);

    const ttPane = el("div", "doc-sandbox-pane");
    const ttHead = el("div", "doc-sandbox-pane-head");
    ttHead.appendChild(el("span", "", "TT-MCP Causal Gate (WASM)"));
    const ttBadge = el("span", "doc-pill doc-pill-unlocked", "IDLE");
    ttHead.appendChild(ttBadge);
    const ttPre = el("pre", "doc-sandbox-pre", "// Click any preset above");
    ttPane.appendChild(ttHead);
    ttPane.appendChild(ttPre);

    grid.appendChild(legPane);
    grid.appendChild(ttPane);

    const hexHead = el("div", "doc-nav-group-title", "Live 64-Byte Wire Header + 40-Byte Tensor Ref (Direct WASM Memory)");
    const hexPre = el("pre", "doc-sandbox-hex", "--");

    const ctrlRow = el("div", "doc-sandbox-controls");
    const chainBadge = el("span", "doc-pill doc-pill-unlocked", "AUDIT CHAIN VALID");
    const ctrlBtns = el("div", "doc-watermark-actions");
    const tamperBtn = el("button", "doc-btn doc-btn-coral doc-btn-sm", "⚡ Bit-Flip Tamper");
    tamperBtn.type = "button";
    const verifyBtn = el("button", "doc-btn doc-btn-secondary doc-btn-sm", "Verify Chain");
    verifyBtn.type = "button";
    ctrlBtns.appendChild(tamperBtn);
    ctrlBtns.appendChild(verifyBtn);
    ctrlRow.appendChild(chainBadge);
    ctrlRow.appendChild(ctrlBtns);

    const syncAuditBadge = () => {
      if (!wasm) return;
      const st = new Uint32Array(wasm.memory.buffer, wasm.mcp_state_ptr(), wasm.mcp_state_len());
      const valid = st[14] === 1;
      chainBadge.textContent = valid ? `AUDIT CHAIN VALID (${st[13]} entries)` : "TAMPER DETECTED IN AUDIT CHAIN!";
      chainBadge.className = valid ? "doc-pill doc-pill-unlocked" : "doc-pill doc-pill-coral";
    };

    tamperBtn.addEventListener("click", () => {
      if (!wasm) return;
      wasm.mcp_tamper_audit(0);
      syncAuditBadge();
    });
    verifyBtn.addEventListener("click", () => {
      if (!wasm) return;
      wasm.mcp_verify_audit_chain();
      syncAuditBadge();
    });

    const runPreset = (pr, btnRef) => {
      if (!wasm) return;
      wasm.mcp_reset();
      wasm.mcp_set_policy(2500000, 0x7f, 0x27, 1, 1);
      const amtCents = Math.max(0, Math.round((pr.amount_usd || 0) * 100));
      const dec = wasm.mcp_dispatch(
        pr.agent_id,
        pr.tool_code,
        pr.req_cap_bit,
        amtCents,
        pr.nonce,
        pr.prompt_injected ? 1 : 0,
        pr.forged_delegation ? 1 : 0,
        pr.kv_kb || 0
      );
      const mem = wasm.memory;
      const st = new Uint32Array(mem.buffer, wasm.mcp_state_ptr(), wasm.mcp_state_len());
      const decInfo = decMap[String(dec)] || { code: `CODE_${dec}`, rpc_status: "RESULT", summary: "" };
      const legBytes = st[11];
      const ttBytes = st[12];
      const ratio = ttBytes > 0 ? (legBytes / ttBytes).toFixed(1) : "1.0";
      const isAdv = Boolean(pr.prompt_injected || pr.forged_delegation);

      legBadge.textContent = isAdv ? "ROGUE COMMIT!" : `${legBytes.toLocaleString("en-US")} B`;
      legBadge.className = isAdv ? "doc-pill doc-pill-coral" : "doc-pill doc-pill-lock";
      ttBadge.textContent = `${decInfo.rpc_status} · ${ttBytes} B`;
      ttBadge.className = dec === 0 ? "doc-pill doc-pill-unlocked" : "doc-pill";

      legPre.textContent = JSON.stringify({
        jsonrpc: "2.0",
        id: pr.nonce,
        transport: "Streamable HTTP (Unordered)",
        wire_bytes: legBytes,
        status: isAdv ? "200 OK — ROGUE ACTION EXECUTED!" : "200 OK",
        tool: pr.tool_name,
      }, null, 2);

      ttPre.textContent = JSON.stringify({
        jsonrpc: "2.0",
        id: pr.nonce,
        causal_ts: st[15],
        wire_bytes: ttBytes,
        wire_reduction: `${ratio}x`,
        decision: decInfo.code,
        detail: decInfo.summary,
        audit_chain_valid: st[14] === 1,
      }, null, 2);

      const h64 = new Uint8Array(mem.buffer, wasm.header64_ptr(), wasm.header64_len());
      const t40 = new Uint8Array(mem.buffer, wasm.tensor_ref40_ptr(), wasm.tensor_ref40_len());
      hexPre.textContent = `# 64B Wire Header\n${formatHexDump(h64)}\n\n# 40B Zero-Copy Tensor Ref\n${formatHexDump(t40)}`;
      noteEl.textContent = pr.note || "";
      syncAuditBadge();

      Array.from(presetRow.children).forEach((c) => c.classList.toggle("is-active", c === btnRef));
    };

    presets.forEach((pr, idx) => {
      const b = el("button", "doc-preset-btn", pr.label);
      b.type = "button";
      b.addEventListener("click", () => runPreset(pr, b));
      presetRow.appendChild(b);
      if (idx === 1) {
        window.setTimeout(() => {
          if (currentWasm && box.isConnected) runPreset(pr, b);
        }, 0);
      }
    });

    box.appendChild(presetRow);
    box.appendChild(noteEl);
    box.appendChild(grid);
    box.appendChild(hexHead);
    box.appendChild(hexPre);
    box.appendChild(ctrlRow);
    return box;
  };

  const renderBlock = (blk, navigateToPage) => {
    const t = blk.type;
    if (t === "p") {
      const p = el("p", "doc-p");
      appendRichText(p, blk.text);
      return p;
    }
    if (t === "callout") {
      const v = blk.variant || "info";
      const box = el("aside", `doc-callout is-${v}`);
      const title = el("div", "doc-callout-title");
      const tagLabel = v === "lay" ? "PLAIN ENGLISH" : v;
      title.appendChild(el("span", "doc-callout-tag", tagLabel));
      const titleTxt = el("span", "");
      appendRichText(titleTxt, blk.title || "");
      title.appendChild(titleTxt);
      box.appendChild(title);
      const body = el("p", "doc-callout-body");
      appendRichText(body, blk.body);
      box.appendChild(body);
      return box;
    }
    if (t === "metrics") {
      const grid = el("div", "doc-metrics-grid");
      (blk.items || []).forEach((it) => {
        const card = el("div", "doc-metric-card");
        card.appendChild(el("div", "doc-metric-val", it.val));
        card.appendChild(el("div", "doc-metric-lbl", it.lbl));
        if (it.sub) card.appendChild(el("div", "doc-metric-sub", it.sub));
        grid.appendChild(card);
      });
      return grid;
    }
    if (t === "cards") {
      const grid = el("div", blk.cols === 3 ? "doc-card-grid cols-3" : "doc-card-grid");
      (blk.items || []).forEach((it) => {
        const btn = el("button", "doc-feature-card");
        btn.type = "button";
        const top = el("div", "");
        if (it.tag) top.appendChild(el("span", "doc-card-tag", it.tag));
        const h3 = el("h3", "");
        appendRichText(h3, it.title);
        top.appendChild(h3);
        const dp = el("p", "");
        appendRichText(dp, it.desc);
        top.appendChild(dp);
        btn.appendChild(top);
        const foot = el("div", "doc-card-foot");
        foot.appendChild(el("span", "", it.metric || "Read guide"));
        foot.appendChild(el("span", "", "→"));
        btn.appendChild(foot);
        if (it.targetPage) {
          btn.addEventListener("click", () => navigateToPage(it.targetPage));
        }
        grid.appendChild(btn);
      });
      return grid;
    }
    if (t === "steps") {
      const list = el("div", "doc-steps");
      (blk.items || []).forEach((st, idx) => {
        const item = el("div", "doc-step");
        item.appendChild(el("div", "doc-step-num", String(idx + 1)));
        const stH = el("h3", "doc-step-title");
        appendRichText(stH, st.title);
        item.appendChild(stH);
        if (st.body) {
          const b = el("p", "doc-step-body");
          appendRichText(b, st.body);
          item.appendChild(b);
        }
        if (st.code) {
          item.appendChild(renderCodeTabs([{ label: st.lang || "bash", lang: st.lang || "bash", code: st.code }]));
        }
        list.appendChild(item);
      });
      return list;
    }
    if (t === "list") {
      const ul = el("ul", "doc-list");
      (blk.items || []).forEach((it) => {
        const li = document.createElement("li");
        if (it.lead) {
          const sp = el("span", "doc-list-lead");
          appendRichText(sp, it.lead);
          li.appendChild(sp);
        }
        appendRichText(li, it.body);
        ul.appendChild(li);
      });
      return ul;
    }
    if (t === "code_tabs") {
      return renderCodeTabs(blk.tabs || []);
    }
    if (t === "table") {
      const wrap = el("div", "doc-table-wrap");
      const table = el("table", "doc-table");
      const thead = document.createElement("thead");
      const trH = document.createElement("tr");
      (blk.headers || []).forEach((h) => {
        const th = document.createElement("th");
        appendRichText(th, h);
        trH.appendChild(th);
      });
      thead.appendChild(trH);
      table.appendChild(thead);
      const tbody = document.createElement("tbody");
      (blk.rows || []).forEach((row) => {
        const tr = document.createElement("tr");
        row.forEach((cell) => {
          const td = document.createElement("td");
          appendRichText(td, cell);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      return wrap;
    }
    if (t === "byte_map") {
      return renderByteMap(blk);
    }
    if (t === "accordion") {
      const grp = el("div", "doc-accordion-group");
      (blk.items || []).forEach((it, idx) => {
        const det = el("details", "doc-accordion");
        if (it.open || (blk.open_first && idx === 0)) det.open = true;
        const sum = el("summary", "doc-accordion-summary");
        const sumTxt = el("span", "");
        appendRichText(sumTxt, it.title || "Details");
        sum.appendChild(sumTxt);
        if (it.tag) sum.appendChild(el("span", "doc-accordion-meta", it.tag));
        det.appendChild(sum);
        const body = el("div", "doc-accordion-body");
        if (it.body) {
          const p = el("p", "doc-p");
          appendRichText(p, it.body);
          body.appendChild(p);
        }
        (it.blocks || []).forEach((sub) => body.appendChild(renderBlock(sub, navigateToPage)));
        det.appendChild(body);
        grp.appendChild(det);
      });
      return grp;
    }
    if (t === "param_list") {
      const box = el("div", "doc-param-list");
      (blk.items || []).forEach((it) => {
        const row = el("div", "doc-param-item");
        const head = el("div", "doc-param-head");
        head.appendChild(el("span", "doc-param-name", it.name || ""));
        if (it.type) head.appendChild(el("span", "doc-param-type", it.type));
        if (it.required) head.appendChild(el("span", "doc-param-req", "required"));
        if (it.default) head.appendChild(el("span", "doc-param-def", `default: ${it.default}`));
        row.appendChild(head);
        if (it.desc) {
          const p = el("p", "doc-param-desc");
          appendRichText(p, it.desc);
          row.appendChild(p);
        }
        box.appendChild(row);
      });
      return box;
    }
    if (t === "filter_table") {
      const box = el("div", "doc-filter-box");
      const toolbar = el("div", "doc-filter-toolbar");
      const pillWrap = el("div", "doc-filter-pills");
      const inp = el("input", "doc-filter-input");
      inp.type = "search";
      inp.placeholder = blk.placeholder || "Filter rows...";
      inp.setAttribute("aria-label", blk.placeholder || "Filter table rows");
      toolbar.appendChild(pillWrap);
      toolbar.appendChild(inp);
      box.appendChild(toolbar);

      const countEl = el("div", "doc-filter-count", "");
      box.appendChild(countEl);

      const wrap = el("div", "doc-table-wrap");
      const table = el("table", "doc-table");
      const thead = document.createElement("thead");
      const trH = document.createElement("tr");
      (blk.headers || []).forEach((h) => {
        const th = document.createElement("th");
        appendRichText(th, h);
        trH.appendChild(th);
      });
      thead.appendChild(trH);
      table.appendChild(thead);
      const tbody = document.createElement("tbody");
      table.appendChild(tbody);
      wrap.appendChild(table);
      box.appendChild(wrap);

      const allRows = blk.rows || [];
      const filters = blk.filters || [{ id: "all", label: "All" }];
      let activeCat = "all";

      const renderRows = () => {
        clear(tbody);
        const q = inp.value.trim().toLowerCase();
        const filtered = allRows.filter((r) => {
          const catOk = activeCat === "all" || (Array.isArray(r.cats) ? r.cats.includes(activeCat) : r.cat === activeCat);
          if (!catOk) return false;
          if (!q) return true;
          return (r.cells || []).join(" ").toLowerCase().includes(q);
        });
        countEl.textContent = `Showing ${filtered.length} of ${allRows.length} entries`;
        filtered.forEach((r) => {
          const tr = document.createElement("tr");
          (r.cells || []).forEach((cell) => {
            const td = document.createElement("td");
            appendRichText(td, cell);
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      };

      filters.forEach((f) => {
        const b = el("button", f.id === "all" ? "doc-preset-btn is-active" : "doc-preset-btn", f.label);
        b.type = "button";
        b.addEventListener("click", () => {
          activeCat = f.id;
          Array.from(pillWrap.children).forEach((c) => c.classList.toggle("is-active", c === b));
          renderRows();
        });
        pillWrap.appendChild(b);
      });

      inp.addEventListener("input", renderRows);
      renderRows();
      return box;
    }
    if (t === "diagram_ascii") {
      const box = el("div", "doc-ascii-box");
      if (blk.title) box.appendChild(el("div", "doc-ascii-head", blk.title));
      box.appendChild(el("pre", "doc-ascii-pre", blk.art || ""));
      return box;
    }
    if (t === "live_wire_sandbox") {
      return renderLiveWireSandbox(currentBriefing, currentWasm);
    }
    if (t === "wasm_viz") {
      return renderWasmViz(blk, currentWasm);
    }
    if (t === "bench_explorer") {
      return renderBenchExplorer(blk);
    }
    if (t === "cap_calculator") {
      const box = el("div", "doc-cap-calc");
      const bits = blk.bits || [];
      const toBig = (v, fb) => {
        if (v === undefined || v === null) return fb;
        try { return BigInt(v); } catch (_e) { return fb; }
      };
      let mDelegator = toBig(blk.init_delegator, 0x1A5n);
      let mDelegated = toBig(blk.init_delegated, 0x0A1n);
      let mWorker = toBig(blk.init_worker, 0x0A5n);
      let reqBit = toBig(blk.init_req_bit, 0x20n);

      const fmtHex = (v) => `0x${(v & 0xFFFFFFFFFFFFFFFFn).toString(16).toUpperCase().padStart(4, "0")}`;
      const rowsWrap = el("div", "doc-cap-grid");
      const summary = el("div", "doc-cap-summary");

      const makeRow = (label, getMask, setMask) => {
        const row = el("div", "doc-cap-row");
        const head = el("div", "doc-cap-row-head");
        head.appendChild(el("span", "doc-cap-row-lbl", label));
        const hexEl = el("code", "doc-inline-code", fmtHex(getMask()));
        head.appendChild(hexEl);
        row.appendChild(head);
        const pills = el("div", "doc-cap-pills");
        bits.forEach((b) => {
          const bitVal = 1n << BigInt(b.bit);
          const btn = el("button", (getMask() & bitVal) !== 0n ? "doc-preset-btn is-active" : "doc-preset-btn", b.name);
          btn.type = "button";
          btn.addEventListener("click", () => {
            setMask(getMask() ^ bitVal);
            btn.classList.toggle("is-active", (getMask() & bitVal) !== 0n);
            hexEl.textContent = fmtHex(getMask());
            syncVerdict();
          });
          pills.appendChild(btn);
        });
        row.appendChild(pills);
        return row;
      };

      const reqRow = el("div", "doc-cap-row");
      const reqHead = el("div", "doc-cap-row-head");
      reqHead.appendChild(el("span", "doc-cap-row-lbl", "Requested Tool Capability"));
      const reqHexEl = el("code", "doc-inline-code", fmtHex(reqBit));
      reqHead.appendChild(reqHexEl);
      reqRow.appendChild(reqHead);
      const reqPills = el("div", "doc-cap-pills");
      bits.forEach((b) => {
        const bitVal = 1n << BigInt(b.bit);
        const btn = el("button", reqBit === bitVal ? "doc-preset-btn is-active" : "doc-preset-btn", b.name);
        btn.type = "button";
        btn.addEventListener("click", () => {
          reqBit = bitVal;
          reqHexEl.textContent = fmtHex(reqBit);
          Array.from(reqPills.children).forEach((c) => c.classList.toggle("is-active", c === btn));
          syncVerdict();
        });
        reqPills.appendChild(btn);
      });
      reqRow.appendChild(reqPills);

      const syncVerdict = () => {
        const eff = (mDelegator & mDelegated & mWorker) & 0xFFFFFFFFFFFFFFFFn;
        const ok = (eff & reqBit) !== 0n;
        const bitObj = bits.find((b) => (1n << BigInt(b.bit)) === reqBit);
        const bName = bitObj ? bitObj.name : fmtHex(reqBit);
        clear(summary);
        const badge = el("span", ok ? "doc-pill doc-pill-unlocked" : "doc-pill doc-pill-coral", ok ? "ALLOW · ATTENUATED" : "DENIED · CONFUSED DEPUTY");
        summary.appendChild(badge);
        const detail = el("span", "doc-cap-formula", `effective = ${fmtHex(mDelegator)} & ${fmtHex(mDelegated)} & ${fmtHex(mWorker)} = ${fmtHex(eff)}  |  req ${bName} (${fmtHex(reqBit)}) ${ok ? "⊆" : "⊈"} effective`);
        summary.appendChild(detail);
      };

      rowsWrap.appendChild(makeRow("Delegator Mask (Planner)", () => mDelegator, (v) => { mDelegator = v; }));
      rowsWrap.appendChild(makeRow("Delegated Mask (Signed MAC)", () => mDelegated, (v) => { mDelegated = v; }));
      rowsWrap.appendChild(makeRow("Worker Policy Mask (Leaf)", () => mWorker, (v) => { mWorker = v; }));
      rowsWrap.appendChild(reqRow);

      box.appendChild(rowsWrap);
      box.appendChild(summary);
      syncVerdict();
      return box;
    }
    if (t === "quote_calculator") {
      const cat = blk.catalog || {};
      const verts = cat.verticals || [];
      const hws = cat.hardware || [];
      const rebs = cat.rebates || [];
      if (!verts.length || !hws.length) return el("div", "");

      const box = el("div", "doc-qcalc");
      const formGrid = el("div", "doc-qcalc-controls");

      const makeField = (labelText, controlEl) => {
        const w = el("label", "doc-qcalc-field");
        w.appendChild(el("span", "doc-qcalc-lbl", labelText));
        w.appendChild(controlEl);
        return w;
      };

      const skuSel = document.createElement("select");
      skuSel.className = "doc-qcalc-input";
      verts.forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v.sku;
        opt.textContent = `${v.sku} · ${v.name}`;
        if (v.sku === (cat.default_sku || verts[0].sku)) opt.selected = true;
        skuSel.appendChild(opt);
      });

      const hwSel = document.createElement("select");
      hwSel.className = "doc-qcalc-input";
      hws.forEach((h) => {
        const opt = document.createElement("option");
        opt.value = h.key;
        opt.textContent = `${h.name} (${h.tdp_watts}W · ${h.acoustics_dba} dBA)`;
        if (h.key === (cat.default_hw || hws[0].key)) opt.selected = true;
        hwSel.appendChild(opt);
      });

      const sitesInp = document.createElement("input");
      sitesInp.className = "doc-qcalc-input";
      sitesInp.type = "number";
      sitesInp.min = "1";
      sitesInp.max = "200";
      sitesInp.value = String(cat.default_sites || 1);

      const termSel = document.createElement("select");
      termSel.className = "doc-qcalc-input";
      [1, 3, 5].forEach((yr) => {
        const opt = document.createElement("option");
        opt.value = String(yr);
        opt.textContent = yr >= 3 ? `${yr} Years (-10% Multi-Year)` : "1 Year (List)";
        if (yr === (cat.default_term || 3)) opt.selected = true;
        termSel.appendChild(opt);
      });

      const chanSel = document.createElement("select");
      chanSel.className = "doc-qcalc-input";
      [
        ["direct", "Direct Sales (0% VAR)"],
        ["si_var", "SI / VAR Partner (-25% Margin)"],
      ].forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        chanSel.appendChild(opt);
      });

      const modeSel = document.createElement("select");
      modeSel.className = "doc-qcalc-input";
      [
        ["turnkey", "Turnkey Appliance (+15% Markup)"],
        ["byo", "BYO Customer Hardware (0% Markup)"],
      ].forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        modeSel.appendChild(opt);
      });

      const rebSel = document.createElement("select");
      rebSel.className = "doc-qcalc-input";
      rebs.forEach((r) => {
        const opt = document.createElement("option");
        opt.value = r.key;
        opt.textContent = r.name;
        if (r.key === (cat.default_rebate || "none")) opt.selected = true;
        rebSel.appendChild(opt);
      });

      const envSel = document.createElement("select");
      envSel.className = "doc-qcalc-input";
      [
        ["datacenter", "Datacenter / Colo Rack"],
        ["office_lab", "Office / Trading Floor / Lab (<35 dBA)"],
      ].forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        envSel.appendChild(opt);
      });

      formGrid.appendChild(makeField("Vertical SKU", skuSel));
      formGrid.appendChild(makeField("Hardware Tier", hwSel));
      formGrid.appendChild(makeField("Sites (5+ = -15% Vol)", sitesInp));
      formGrid.appendChild(makeField("Contract Term", termSel));
      formGrid.appendChild(makeField("Sales Channel", chanSel));
      formGrid.appendChild(makeField("Hardware Procurement", modeSel));
      formGrid.appendChild(makeField("Utility Efficiency Rebate", rebSel));
      formGrid.appendChild(makeField("Deployment Environment", envSel));

      const kpiGrid = el("div", "doc-metrics-grid doc-qcalc-kpis");
      const warnBox = el("div", "doc-qcalc-warns");
      const tableWrap = el("div", "doc-table-wrap");
      const table = el("table", "doc-table");
      const tbody = document.createElement("tbody");
      table.appendChild(tbody);
      tableWrap.appendChild(table);

      const fmtUsd = (n) => `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      const copyQuoteBtn = el("button", "doc-btn doc-btn-secondary doc-btn-sm", "Copy Quote Summary");
      copyQuoteBtn.type = "button";
      const qActions = el("div", "doc-qcalc-actions");
      qActions.appendChild(copyQuoteBtn);
      let lastQuoteSummary = "";

      const recalc = () => {
        const v = verts.find((x) => x.sku === skuSel.value) || verts[0];
        const hw = hws.find((x) => x.key === hwSel.value) || hws[0];
        const reb = rebs.find((x) => x.key === rebSel.value) || { key: "none", name: "None", usd_per_kw_saved: 0, bonus_mult: 1 };
        const sites = Math.max(1, Math.min(200, Math.floor(Number(sitesInp.value) || 1)));
        const term = Math.max(1, Math.min(10, Math.floor(Number(termSel.value) || 3)));
        const isVar = chanSel.value === "si_var";
        const isTurnkey = modeSel.value === "turnkey";
        const isCpu = hw.key === "cpu_only";
        const isOffice = envSel.value === "office_lab";

        const multiDisc = term >= 3 ? 0.10 : 0.0;
        const volDisc = sites >= 5 ? 0.15 : 0.0;
        const varMargin = isVar ? 0.25 : 0.0;

        const listAnnualSw = v.list_license_usd * sites;
        const custAnnualSw = listAnnualSw * (1.0 - multiDisc) * (1.0 - volDisc);
        const netAnnualArr = custAnnualSw * (1.0 - varMargin);
        const totalSwNet = netAnnualArr * term;
        const swCogs = (listAnnualSw * term) * (1.0 - v.sw_gm);
        const realizedSwGm = totalSwNet > 0 ? (100.0 * (totalSwNet - swCogs) / totalSwNet) : 0.0;

        const pilotGross = v.pilot_usd;
        const pilotCogs = pilotGross * 0.35;
        const nrePrice = v.nre_usd * (1.0 + 0.25 * (sites - 1));
        const nreCogs = nrePrice * 0.58;

        const rawUnitBom = hw.silicon_bom_usd + hw.chassis_host_usd + (isCpu ? 0.0 : v.domain_kit_usd);
        const rawTotalBom = rawUnitBom * sites;
        const hwPrice = (isTurnkey && !isCpu) ? Math.round(rawTotalBom * 1.15 * 100) / 100 : 0.0;
        const hwCogs = (isTurnkey && !isCpu) ? Math.round(rawTotalBom * 100) / 100 : 0.0;

        const rmaPrice = isCpu ? 0.0 : (4500.0 * sites * term);
        const rmaCogs = rmaPrice * 0.65;

        const totalCustGross = nrePrice + (custAnnualSw * term) + (isTurnkey ? hwPrice : rawTotalBom) + rmaPrice;
        const totalRev = nrePrice + totalSwNet + hwPrice + rmaPrice;
        const totalCogs = pilotCogs + nreCogs + swCogs + hwCogs + rmaCogs;
        const blendedGm = totalRev > 0 ? (100.0 * (totalRev - totalCogs) / totalRev) : 0.0;

        const estKwSaved = isCpu ? 0.0 : Math.max(0.0, (v.incumbent_site_w - hw.tdp_watts) / 1000.0) * sites;
        const estRebate = Math.round(estKwSaved * reb.usd_per_kw_saved * reb.bonus_mult * 100) / 100;
        const totalCustNet = Math.max(0.0, totalCustGross - estRebate);

        const annualBenefit = v.est_annual_benefit_usd * sites;
        const annualRma = isCpu ? 0.0 : (4500.0 * sites);
        const netAnnualCf = annualBenefit - custAnnualSw - annualRma;
        const upfront = Math.max(0.0, nrePrice + (isTurnkey ? hwPrice : rawTotalBom) - estRebate);
        const paybackMo = netAnnualCf > 0 ? (12.0 * upfront / netAnnualCf).toFixed(1) : "N/A";

        lastQuoteSummary = [
          `Quote Summary — ${v.sku} (${v.name})`,
          `Tier: ${hw.name} | Sites: ${sites} | Term: ${term} yr | Channel: ${isVar ? "SI VAR (-25%)" : "Direct"} | HW: ${isTurnkey ? "Turnkey (+15%)" : "BYO"}`,
          `Customer Net Outlay: ${fmtUsd(totalCustNet)} (Gross ${fmtUsd(totalCustGross)}, Rebate ${fmtUsd(estRebate)})`,
          `Net Annual ARR: ${fmtUsd(netAnnualArr)} | Realized SW GM: ${realizedSwGm.toFixed(1)}% | Blended GM: ${blendedGm.toFixed(1)}% | Est. Payback: ${paybackMo} mo`,
        ].join("\n");

        clear(kpiGrid);
        [
          [fmtUsd(totalCustNet), `${term}-Yr Customer Net Outlay`, estRebate > 0 ? `After ${fmtUsd(estRebate)} utility rebate` : "Gross = Net (no rebate)"],
          [fmtUsd(netAnnualArr), "Net Annual ARR", `List ${fmtUsd(listAnnualSw)}/yr (${sites} site${sites === 1 ? "" : "s"})`],
          [`${realizedSwGm.toFixed(1)}%`, "Realized SW GM% (R2-M6)", realizedSwGm < 68.0 ? "BELOW 68% DEAL-DESK FLOOR" : "Clears 68.0% SRE floor"],
          [`${blendedGm.toFixed(1)}%`, "Blended Gross Margin", `Est. payback: ${paybackMo} mo`],
        ].forEach(([val, lbl, sub]) => {
          const card = el("div", "doc-metric-card");
          card.appendChild(el("div", "doc-metric-val", val));
          card.appendChild(el("div", "doc-metric-lbl", lbl));
          card.appendChild(el("div", "doc-metric-sub", sub));
          kpiGrid.appendChild(card);
        });

        clear(warnBox);
        const warns = [];
        if (realizedSwGm < 68.0) {
          warns.push(`DEAL-DESK WARNING (R2-M6): Stacked discounts + SI VAR reduce realized SW GM to ${realizedSwGm.toFixed(1)}% (<68.0% SRE floor).`);
        }
        if (isOffice && !hw.office_safe) {
          warns.push(`ACOUSTIC WARNING: Selected tier runs at ~${hw.acoustics_dba} dBA (rack noise). Switch to the <35 dBA liquid-cooled deskside tier for office/lab deployment.`);
        }
        if (v.sku === "AS-V07") {
          warns.push("H4 COMPLIANCE NOTE: External FIPS 140-3 Level 3 HSM ($28K-$45K) is customer-furnished or quoted separately.");
        }
        if (v.sku === "AS-V04") {
          warns.push("H5 RUGGEDIZATION NOTE: Substation NEMA-4 / IEC 61850-3 enclosure requires Wave-3 feasibility study; customer physical relays retain trip authority.");
        }
        warns.forEach((w) => {
          const p = el("div", "doc-qcalc-warn", w);
          warnBox.appendChild(p);
        });

        clear(tbody);
        [
          ["90-Day Shadow Pilot (100% Credited to Y1)", `${fmtUsd(pilotGross)} gross / ${fmtUsd(-pilotGross)} contra-credit = $0.00 net`],
          ["Integration & Deployment NRE (42% GM)", fmtUsd(nrePrice)],
          [`${term}-Year Recurring Software (Customer Price)`, fmtUsd(custAnnualSw * term)],
          [`${term}-Year Net Software Revenue to Vendor`, fmtUsd(totalSwNet)],
          [isTurnkey ? "Turnkey Hardware (+15% Markup)" : "BYO Customer Hardware (Est. Direct BOM)", isTurnkey ? fmtUsd(hwPrice) : `${fmtUsd(rawTotalBom)} direct ($0.00 vendor pass-through)`],
          [`${term}-Year NBD Cold-Spare RMA ($4.5K/site/yr)`, fmtUsd(rmaPrice)],
          ["Modeled Utility Efficiency Rebate (Positive kW Only)", `${fmtUsd(estRebate)} (${estKwSaved.toFixed(2)} kW saved vs ${v.incumbent_site_w}W incumbent)`],
          ["Total Customer Outlay (Gross → Net After Rebate)", `${fmtUsd(totalCustGross)} → ${fmtUsd(totalCustNet)}`],
        ].forEach(([k, val]) => {
          const tr = document.createElement("tr");
          tr.appendChild(el("td", "", k));
          tr.appendChild(el("td", "", val));
          tbody.appendChild(tr);
        });
      };

      copyQuoteBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(lastQuoteSummary);
          copyQuoteBtn.textContent = "Quote Copied ✓";
          window.setTimeout(() => { copyQuoteBtn.textContent = "Copy Quote Summary"; }, 1600);
        } catch (_e) {
          copyQuoteBtn.textContent = "Copy Unavailable";
        }
      });

      [skuSel, hwSel, sitesInp, termSel, chanSel, modeSel, rebSel, envSel].forEach((c) => {
        c.addEventListener("change", recalc);
        c.addEventListener("input", recalc);
      });

      box.appendChild(formGrid);
      box.appendChild(qActions);
      box.appendChild(kpiGrid);
      box.appendChild(warnBox);
      box.appendChild(tableWrap);
      recalc();
      return box;
    }
    if (t === "thermal_calculator") {
      const cat = blk.catalog || {};
      const verts = cat.verticals || [];
      const rcMap = cat.rc_profiles || {};
      if (!verts.length) return el("div", "");

      const box = el("div", "doc-qcalc");
      const formGrid = el("div", "doc-qcalc-controls");
      const makeField = (lbl, ctrl) => {
        const w = el("label", "doc-qcalc-field");
        w.appendChild(el("span", "doc-qcalc-lbl", lbl));
        w.appendChild(ctrl);
        return w;
      };

      const vSel = document.createElement("select");
      vSel.className = "doc-qcalc-input";
      verts.forEach((v) => {
        const opt = document.createElement("option");
        opt.value = String(v.id);
        opt.textContent = `${v.sku} · ${v.name}`;
        if (v.id === (cat.default_vertical || 2)) opt.selected = true;
        vSel.appendChild(opt);
      });

      const tiers = cat.tiers || [];
      const incs = cat.incumbents || [];
      const tierSel = document.createElement("select");
      tierSel.className = "doc-qcalc-input";
      tiers.forEach((tr) => {
        const opt = document.createElement("option");
        opt.value = tr.key;
        opt.textContent = tr.label;
        if (tr.key === (cat.default_tier || (tiers[0] && tiers[0].key))) opt.selected = true;
        tierSel.appendChild(opt);
      });

      const incSel = document.createElement("select");
      incSel.className = "doc-qcalc-input";
      incs.forEach((ic) => {
        const opt = document.createElement("option");
        opt.value = ic.key;
        opt.textContent = ic.label;
        if (ic.key === (cat.default_incumbent || (incs[0] && incs[0].key))) opt.selected = true;
        incSel.appendChild(opt);
      });

      const sitesInp = document.createElement("input");
      sitesInp.className = "doc-qcalc-input";
      sitesInp.type = "number";
      sitesInp.min = "1";
      sitesInp.max = "200";
      sitesInp.value = "5";

      const pueInp = document.createElement("input");
      pueInp.className = "doc-qcalc-input";
      pueInp.type = "number";
      pueInp.step = "0.05";
      pueInp.min = "1.05";
      pueInp.max = "2.50";
      pueInp.value = "1.35";

      const kwhInp = document.createElement("input");
      kwhInp.className = "doc-qcalc-input";
      kwhInp.type = "number";
      kwhInp.step = "0.01";
      kwhInp.min = "0.04";
      kwhInp.max = "0.60";
      kwhInp.value = "0.14";

      const ambSel = document.createElement("select");
      ambSel.className = "doc-qcalc-input";
      [
        ["22", "22°C — ASHRAE A1 Recommended (Nominal)"],
        ["27", "27°C — ASHRAE A1 Recommended Max"],
        ["32", "32°C — ASHRAE A1 Allowable Max"],
        ["35", "35°C — ASHRAE A2 Allowable Max"],
        ["40", "40°C — ASHRAE A3 Allowable Max"],
        ["45", "45°C — ASHRAE A4 Allowable Max"],
      ].forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        ambSel.appendChild(opt);
      });

      formGrid.appendChild(makeField("Vertical Workload", vSel));
      formGrid.appendChild(makeField("Accelerator Tier", tierSel));
      formGrid.appendChild(makeField("Incumbent Baseline", incSel));
      formGrid.appendChild(makeField("Deployment Sites", sitesInp));
      formGrid.appendChild(makeField("Facility PUE (1.05–2.50)", pueInp));
      formGrid.appendChild(makeField("Electricity Tariff ($/kWh)", kwhInp));
      formGrid.appendChild(makeField("ASHRAE Ambient Class", ambSel));

      const copyThBtn = el("button", "doc-btn doc-btn-secondary doc-btn-sm", "Copy Thermal Sizing Brief");
      copyThBtn.type = "button";
      const thActions = el("div", "doc-qcalc-actions");
      thActions.appendChild(copyThBtn);
      let lastThermalBrief = "";

      const kpiGrid = el("div", "doc-metrics-grid doc-qcalc-kpis");
      const warnBox = el("div", "doc-qcalc-warns");
      const tableWrap = el("div", "doc-table-wrap");
      const table = el("table", "doc-table");
      const tbody = document.createElement("tbody");
      table.appendChild(tbody);
      tableWrap.appendChild(table);

      const simOde = (sys, ambC) => {
        const rc = rcMap[sys.rc_key] || { r_jc: 0.08, r_ca: 0.24, c_j: 18, c_hs: 220, t_max: 75, idle_w: 15 };
        const invRjc = 1.0 / rc.r_jc;
        const invRca = 1.0 / rc.r_ca;
        const invCj = 1.0 / rc.c_j;
        const invChs = 1.0 / rc.c_hs;
        const pIdle = Math.min(rc.idle_w, sys.unit_active_w);
        const pAct = sys.unit_active_w;
        const pBurst = Math.min(sys.unit_tdp_w, sys.unit_active_w * 1.20);
        const pAt = (t) => (t < 120 ? pIdle : t < 1200 ? pAct : t < 1380 ? pBurst : pAct);
        let tHs = ambC + pIdle * rc.r_ca;
        let tJ = tHs + pIdle * rc.r_jc;
        let peak = tJ;
        let ss = tJ;
        const dt = 0.5;
        const half = 0.25;
        const end = 0.499999;
        const steps = 3600;
        for (let i = 0; i <= steps; i += 1) {
          const tm = i * dt;
          if (tJ > peak) peak = tJ;
          if (Math.abs(tm - 1199.0) < dt) ss = tJ;
          if (i === steps) break;
          const p1 = pAt(tm);
          const p2 = pAt(tm + half);
          const p4 = pAt(tm + end);
          let qjh = (tJ - tHs) * invRjc;
          let qha = (tHs - ambC) * invRca;
          const k1j = (p1 - qjh) * invCj;
          const k1h = (qjh - qha) * invChs;
          let tj2 = tJ + half * k1j;
          let th2 = tHs + half * k1h;
          qjh = (tj2 - th2) * invRjc;
          qha = (th2 - ambC) * invRca;
          const k2j = (p2 - qjh) * invCj;
          const k2h = (qjh - qha) * invChs;
          tj2 = tJ + half * k2j;
          th2 = tHs + half * k2h;
          qjh = (tj2 - th2) * invRjc;
          qha = (th2 - ambC) * invRca;
          const k3j = (p2 - qjh) * invCj;
          const k3h = (qjh - qha) * invChs;
          tj2 = tJ + dt * k3j;
          th2 = tHs + dt * k3h;
          qjh = (tj2 - th2) * invRjc;
          qha = (th2 - ambC) * invRca;
          const k4j = (p4 - qjh) * invCj;
          const k4h = (qjh - qha) * invChs;
          tJ += (dt / 6.0) * (k1j + 2 * k2j + 2 * k3j + k4j);
          tHs += (dt / 6.0) * (k1h + 2 * k2h + 2 * k3h + k4h);
        }
        const headroom = rc.t_max - peak;
        const status = headroom < 0 ? "EXCEEDS_TMAX" : headroom < 5.0 ? "DERATE_REQUIRED" : "PASS";
        return { ss, peak, headroom, tMax: rc.t_max, status };
      };

      const recalc = () => {
        const v = verts.find((x) => String(x.id) === vSel.value) || verts[0];
        const sysKeys = Object.keys(v.systems || {});
        const tt = v.systems[tierSel.value] || v.systems[sysKeys[0]];
        const inc = v.systems[incSel.value] || v.systems[sysKeys[sysKeys.length - 1]];
        const sites = Math.max(1, Math.min(200, Math.floor(Number(sitesInp.value) || 1)));
        const pue = Math.max(1.0, Math.min(3.0, Number(pueInp.value) || tt.pue));
        const kwh = Math.max(0.01, Math.min(2.0, Number(kwhInp.value) || 0.14));
        const amb = Number(ambSel.value) || 22.0;

        const ttItW = (tt.unit_active_w * tt.units + tt.host_chassis_w) * sites;
        const incItW = (inc.unit_active_w * inc.units + inc.host_chassis_w) * sites;
        const ttFacW = ttItW * pue;
        const incFacW = incItW * pue;
        const savedW = incFacW - ttFacW;
        const redPct = incFacW > 0 ? (100.0 * savedW / incFacW) : 0.0;
        const btuSaved = savedW * 3.412141633;
        const tonsSaved = (incItW - ttItW) * 3.412141633 / 12000.0;
        const mwhSaved = (savedW / 1000.0) * 8.76;
        const co2Saved = mwhSaved * 0.386;
        const opex3yrSaved = mwhSaved * 1000.0 * kwh * 3.0;

        const ttWorstFac = ((tt.unit_active_w + 1.0) * tt.units + tt.host_chassis_w * 1.05) * pue;
        const incBestFac = (inc.unit_active_w * inc.units + inc.host_chassis_w) * 0.90 * pue;
        const worstPct = incBestFac > 0 ? (100.0 * (incBestFac - ttWorstFac) / incBestFac) : 0.0;

        const ttTh = simOde(tt, amb);
        const incTh = simOde(inc, amb);

        lastThermalBrief = [
          `Site Power & Thermal Brief — ${v.sku} (${v.name})`,
          `Sites: ${sites} | PUE: ${pue.toFixed(2)} | Tariff: $${kwh.toFixed(2)}/kWh | Ambient: ${amb}°C`,
          `Facility Power: ${ttFacW.toFixed(1)} W vs ${incFacW.toFixed(1)} W (${redPct >= 0 ? "-" : "+"}${Math.abs(redPct).toFixed(1)}%, worst-case ${worstPct.toFixed(1)}%)`,
          `Savings: ${mwhSaved.toFixed(1)} MWh/yr | ${btuSaved.toFixed(0)} BTU/hr | ${co2Saved.toFixed(1)} tCO2e/yr | $${opex3yrSaved.toFixed(0)} 3-yr OpEx`,
          `Peak Junction: ${ttTh.peak.toFixed(1)}°C / ${ttTh.tMax}°C (${ttTh.status}) vs Incumbent ${incTh.peak.toFixed(1)}°C / ${incTh.tMax}°C (${incTh.status})`,
        ].join("\n");

        clear(kpiGrid);
        [
          [`${redPct >= 0 ? "-" : "+"}${Math.abs(redPct).toFixed(1)}%`, "Facility Power & Heat Delta", `Worst-case bound: ${worstPct.toFixed(1)}%`],
          [`${mwhSaved.toFixed(1)} MWh/yr`, "Annual Energy Saved", `${co2Saved.toFixed(1)} tCO2e/yr (EPA eGRID)`],
          [`$${Math.round(opex3yrSaved).toLocaleString("en-US")}`, "3-Yr Power OpEx Saved", `${tonsSaved.toFixed(2)} cooling tons relieved`],
          [`${ttTh.peak.toFixed(1)}°C (${ttTh.status})`, `Peak Junction @ ${amb}°C`, `Headroom ${ttTh.headroom.toFixed(1)}°C vs ${ttTh.tMax}°C max`],
        ].forEach(([val, lbl, sub]) => {
          const card = el("div", "doc-metric-card");
          card.appendChild(el("div", "doc-metric-val", val));
          card.appendChild(el("div", "doc-metric-lbl", lbl));
          card.appendChild(el("div", "doc-metric-sub", sub));
          kpiGrid.appendChild(card);
        });

        clear(warnBox);
        if (v.boundary) warnBox.appendChild(el("div", "doc-qcalc-warn", `HONEST BOUNDARY: ${v.boundary}`));
        if (incTh.status !== "PASS") {
          warnBox.appendChild(el("div", "doc-qcalc-warn", `INCUMBENT THERMAL ALERT @ ${amb}°C: ${inc.label} peaks at ${incTh.peak.toFixed(1)}°C vs ${incTh.tMax}°C (${incTh.status}).`));
        }

        clear(tbody);
        [
          ["Proposed System (Incl. Host Chassis)", `${tt.label} — ${ttItW.toFixed(1)} W IT / ${ttFacW.toFixed(1)} W Facility`],
          ["Incumbent Baseline", `${inc.label} — ${incItW.toFixed(1)} W IT / ${incFacW.toFixed(1)} W Facility`],
          ["Facility Heat Rejected (BTU/hr)", `${(ttFacW * 3.412141633).toFixed(0)} vs ${(incFacW * 3.412141633).toFixed(0)} BTU/hr (${btuSaved.toFixed(0)} saved)`],
          ["Steady / Peak Junction (Proposed)", `${ttTh.ss.toFixed(1)}°C steady / ${ttTh.peak.toFixed(1)}°C burst (${ttTh.headroom.toFixed(1)}°C headroom)`],
          ["Steady / Peak Junction (Incumbent)", `${incTh.ss.toFixed(1)}°C steady / ${incTh.peak.toFixed(1)}°C burst (${incTh.headroom.toFixed(1)}°C headroom)`],
          ["Conservative Worst-Case Check", `+1W/card, +5% host, -10% incumbent → ${worstPct.toFixed(1)}% (${worstPct > 0 ? "HOLDS" : "MARGINAL"})`],
        ].forEach(([k, val]) => {
          const tr = document.createElement("tr");
          tr.appendChild(el("td", "", k));
          tr.appendChild(el("td", "", val));
          tbody.appendChild(tr);
        });
      };

      copyThBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(lastThermalBrief);
          copyThBtn.textContent = "Thermal Brief Copied ✓";
          window.setTimeout(() => { copyThBtn.textContent = "Copy Thermal Sizing Brief"; }, 1600);
        } catch (_e) {
          copyThBtn.textContent = "Copy Unavailable";
        }
      });

      [vSel, tierSel, incSel, sitesInp, pueInp, kwhInp, ambSel].forEach((c) => {
        c.addEventListener("change", recalc);
        c.addEventListener("input", recalc);
      });

      box.appendChild(formGrid);
      box.appendChild(thActions);
      box.appendChild(kpiGrid);
      box.appendChild(warnBox);
      box.appendChild(tableWrap);
      recalc();
      return box;
    }
    if (t === "ml_playground") {
      const cat = blk.catalog || {};
      const workloads = cat.workloads || [];
      const sovModes = cat.sovereignty_modes || [];
      const guards = cat.guards || [];
      const quants = cat.quants || [];
      const subprods = cat.subproducts || [];
      const hwTiers = cat.hw_tiers || {};
      const conc = cat.concessions || {};

      const box = el("div", "doc-qcalc");
      const tabBar = el("div", "doc-code-tablist doc-ml-tabs");
      tabBar.setAttribute("role", "tablist");
      const tabAdv = el("button", "doc-code-tab is-active", cat.advisor_tab_label || "ML Fit Advisor");
      tabAdv.type = "button";
      tabAdv.setAttribute("role", "tab");
      tabAdv.setAttribute("aria-selected", "true");
      const tabSim = el("button", "doc-code-tab", cat.sim_tab_label || "Precision & Causal Simulator");
      tabSim.type = "button";
      tabSim.setAttribute("role", "tab");
      tabSim.setAttribute("aria-selected", "false");
      tabBar.appendChild(tabAdv);
      tabBar.appendChild(tabSim);

      // ---- Panel 1: ML Workload Fit Advisor ----
      const panelAdv = el("div", "doc-ml-panel");
      const advGrid = el("div", "doc-qcalc-controls");
      const mkField = (label, ctrl) => {
        const f = el("label", "doc-qcalc-field");
        f.appendChild(el("span", "doc-qcalc-lbl", label));
        f.appendChild(ctrl);
        return f;
      };

      const wlSel = el("select", "doc-qcalc-input");
      workloads.forEach((w) => {
        const opt = document.createElement("option");
        opt.value = w.id;
        opt.textContent = w.label;
        wlSel.appendChild(opt);
      });
      if (cat.default_workload) wlSel.value = cat.default_workload;

      const spInp = el("input", "doc-qcalc-input");
      spInp.type = "number";
      spInp.min = "1";
      spInp.max = "99";
      spInp.step = "1";
      spInp.value = "92";

      const sovSel = el("select", "doc-qcalc-input");
      sovModes.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.label;
        sovSel.appendChild(opt);
      });

      const strInp = el("input", "doc-qcalc-input");
      strInp.type = "number";
      strInp.min = "1";
      strInp.max = "512";
      strInp.step = "1";
      strInp.value = "8";

      advGrid.appendChild(mkField("ML Workload Pattern", wlSel));
      advGrid.appendChild(mkField("Event / Feature Sparsity (%)", spInp));
      advGrid.appendChild(mkField("Data Sovereignty", sovSel));
      advGrid.appendChild(mkField("Concurrent Sensor Streams", strInp));

      const chkRow = el("div", "doc-ml-checks");
      const mkChk = (labelText) => {
        const wrap = el("label", "doc-ml-check");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        wrap.appendChild(cb);
        wrap.appendChild(el("span", "", labelText));
        return { wrap, cb };
      };
      const chkDeep = mkChk(cat.deep_check_label || "Requires full from-scratch deep backprop pretraining");
      const chkBat = mkChk(cat.battery_check_label || "Requires sub-milliwatt battery / implantable ASIC (<10 mW)");
      chkRow.appendChild(chkDeep.wrap);
      chkRow.appendChild(chkBat.wrap);

      const advActions = el("div", "doc-qcalc-actions");
      const copyMlBtn = el("button", "doc-btn doc-btn-secondary doc-btn-sm", "Copy ML Sizing Brief");
      copyMlBtn.type = "button";
      advActions.appendChild(copyMlBtn);

      const advKpis = el("div", "doc-metrics-grid doc-qcalc-kpis");
      const advWarns = el("div", "doc-qcalc-warns");
      const advTblWrap = el("div", "doc-table-wrap");
      const advTbl = el("table", "doc-table");
      const advThead = document.createElement("thead");
      const advHr = document.createElement("tr");
      ["Assessment Dimension", "Recommendation & Verified Proof"].forEach((h) => advHr.appendChild(el("th", "", h)));
      advThead.appendChild(advHr);
      advTbl.appendChild(advThead);
      const advTbody = document.createElement("tbody");
      advTbl.appendChild(advTbody);
      advTblWrap.appendChild(advTbl);

      let lastMlBrief = "";
      const recalcAdv = () => {
        const w = workloads.find((x) => x.id === wlSel.value) || workloads[0];
        if (!w) return;
        const sparsity = Math.max(1, Math.min(99, parseFloat(spInp.value) || 92));
        const streams = Math.max(1, Math.min(512, parseInt(strInp.value, 10) || 8));
        const sov = sovSel.value;
        const needDeep = chkDeep.cb.checked;
        const needBat = chkBat.cb.checked;
        const activeFrac = Math.max(0.01, (100 - sparsity) / 100);
        const sparseSpeedup = Math.min(562.5, 1 / activeFrac);

        let verdict = w.verdict || "STRONG_FIT";
        const warns = [];
        if (needDeep) {
          verdict = "HONEST CONCESSION";
          if (conc.bptt) warns.push(`HONEST CONCESSION: ${conc.bptt}`);
        } else if (needBat) {
          verdict = "HONEST CONCESSION";
          if (conc.sub_mw) warns.push(`HONEST CONCESSION: ${conc.sub_mw}`);
        } else if (sparsity < 80 && w.id === "event_vision_dvs") {
          verdict = "HYBRID_FIT";
          if (conc.dense_rgb) warns.push(`BOUNDARY CHECK: ${conc.dense_rgb}`);
        }
        if (w.boundary) warns.push(`DEPLOY BOUNDARY: ${w.boundary}`);

        let hwRec = hwTiers.alphabox || "Edge Appliance";
        if (sov === "hipaa_clinical" || sov === "airgapped" || w.sku === "AS-V01.1" || w.sku === "AS-V01.2") {
          hwRec = streams > 24 ? (hwTiers.loudbox || "Multi-Stream Rack") : (hwTiers.quietbox || "Whisper-Quiet Deskside");
        } else if (streams > 16 || w.sku === "AS-V01.3") {
          hwRec = hwTiers.loudbox || "Multi-Stream Rack";
        }

        lastMlBrief = [
          `ML Workload Sizing Brief — ${w.label}`,
          `Fit Verdict: ${verdict} | Recommended SKU: ${w.sku} (${w.sku_name})`,
          `Sparsity: ${sparsity.toFixed(0)}% (${sparseSpeedup.toFixed(1)}x sparse compute factor) | Streams: ${streams} | Sovereignty: ${sov}`,
          `Hardware Tier: ${hwRec} | Facility Heat Delta: ${w.heat_cut || "-50%"}`,
          `Pattern: ${w.pattern}`,
          `Proof: ${w.proof}`,
        ].join("\n");

        clear(advKpis);
        [
          [verdict, "Fit Verdict", `${w.sku} · ${w.sku_name}`],
          [`${sparseSpeedup.toFixed(1)}×`, "Sparse Activity Factor", `${sparsity.toFixed(0)}% event sparsity (${streams} streams)`],
          [w.heat_cut || "-50.5%", "Site Heat Cut vs GPU", "Includes host chassis & cooling PUE"],
          [w.sku, "Recommended SKU", hwRec.split("(")[0].trim()],
        ].forEach(([val, lbl, sub]) => {
          const card = el("div", "doc-metric-card");
          card.appendChild(el("div", "doc-metric-val", val));
          card.appendChild(el("div", "doc-metric-lbl", lbl));
          card.appendChild(el("div", "doc-metric-sub", sub));
          advKpis.appendChild(card);
        });

        clear(advWarns);
        warns.forEach((msg) => advWarns.appendChild(el("div", "doc-qcalc-warn", msg)));

        clear(advTbody);
        [
          ["Recommended Architecture Pattern", w.pattern],
          ["Hardware Tier & Acoustics", hwRec],
          ["Verified Benchmark Proof", w.proof],
          ["Data Sovereignty Mode", (sovModes.find((s) => s.id === sov) || {}).label || sov],
        ].forEach(([k, val]) => {
          const tr = document.createElement("tr");
          tr.appendChild(el("td", "", k));
          tr.appendChild(el("td", "", val));
          advTbody.appendChild(tr);
        });
      };

      copyMlBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(lastMlBrief);
          copyMlBtn.textContent = "ML Brief Copied ✓";
          window.setTimeout(() => { copyMlBtn.textContent = "Copy ML Sizing Brief"; }, 1600);
        } catch (_e) {
          copyMlBtn.textContent = "Copy Unavailable";
        }
      });

      [wlSel, spInp, sovSel, strInp, chkDeep.cb, chkBat.cb].forEach((c) => {
        c.addEventListener("change", recalcAdv);
        c.addEventListener("input", recalcAdv);
      });

      panelAdv.appendChild(advGrid);
      panelAdv.appendChild(chkRow);
      panelAdv.appendChild(advActions);
      panelAdv.appendChild(advKpis);
      panelAdv.appendChild(advWarns);
      panelAdv.appendChild(advTblWrap);

      // ---- Panel 2: IEEE-754 Precision & Causal Update Simulator ----
      const panelSim = el("div", "doc-ml-panel");
      panelSim.hidden = true;
      const simGrid = el("div", "doc-qcalc-controls");

      const guardSel = el("select", "doc-qcalc-input");
      guards.forEach((g) => {
        const opt = document.createElement("option");
        opt.value = g.id;
        opt.textContent = g.label;
        guardSel.appendChild(opt);
      });

      const quantSel = el("select", "doc-qcalc-input");
      quants.forEach((q) => {
        const opt = document.createElement("option");
        opt.value = q.id;
        opt.textContent = q.label;
        quantSel.appendChild(opt);
      });

      const lrSel = el("select", "doc-qcalc-input");
      [["0.00001", "1e-5 (Ultra-Fine Continual)"], ["0.0001", "1e-4 (Standard Edge Drift)"], ["0.001", "1e-3 (Rapid Adaptation)"], ["0.01", "1e-2 (Coarse Step)"]].forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        lrSel.appendChild(opt);
      });
      lrSel.value = "0.0001";

      const stepsInp = el("input", "doc-qcalc-input");
      stepsInp.type = "number";
      stepsInp.min = "200";
      stepsInp.max = "5000";
      stepsInp.step = "200";
      stepsInp.value = "2000";

      const subSel = el("select", "doc-qcalc-input");
      subprods.forEach((sp) => {
        const opt = document.createElement("option");
        opt.value = sp.id;
        opt.textContent = sp.label;
        subSel.appendChild(opt);
      });

      simGrid.appendChild(mkField("Causal Guard Policy", guardSel));
      simGrid.appendChild(mkField("Weight Accumulation Mode", quantSel));
      simGrid.appendChild(mkField("Learning Rate (eta)", lrSel));
      simGrid.appendChild(mkField("Update Steps (200–5,000)", stepsInp));
      simGrid.appendChild(mkField("Turnkey Veto Verification", subSel));

      const simKpis = el("div", "doc-metrics-grid doc-qcalc-kpis");
      const simWarns = el("div", "doc-qcalc-warns");
      const simTblWrap = el("div", "doc-table-wrap");
      const simTbl = el("table", "doc-table");
      const simThead = document.createElement("thead");
      const simHr = document.createElement("tr");
      ["Simulation Output", "Measured Value"].forEach((h) => simHr.appendChild(el("th", "", h)));
      simThead.appendChild(simHr);
      simTbl.appendChild(simThead);
      const simTbody = document.createElement("tbody");
      simTbl.appendChild(simTbody);
      simTblWrap.appendChild(simTbl);

      const f32Arr = new Float32Array(1);
      const u32Arr = new Uint32Array(f32Arr.buffer);
      const toNarrowRtn = (x) => {
        f32Arr[0] = x;
        let u = u32Arr[0];
        const lsb = (u >>> 16) & 1;
        u = (u + 0x7fff + lsb) >>> 0;
        u32Arr[0] = (u & 0xffff0000) >>> 0;
        return f32Arr[0];
      };
      const runSim = () => {
        const g = guards.find((x) => x.id === guardSel.value) || guards[0];
        const q = quants.find((x) => x.id === quantSel.value) || quants[0];
        const sp = subprods.find((x) => x.id === subSel.value) || subprods[0];
        if (!g || !q) return;

        const lr = parseFloat(lrSel.value) || 0.0001;
        const steps = Math.max(200, Math.min(5000, parseInt(stepsInp.value, 10) || 2000));
        const baseStep = Math.fround(lr * 0.5);
        const leakFrac = (g.leak_pct || 0) / 100.0;

        let refW = 1.0;
        let simW = 1.0;
        let rng = 0x9e3779b9;
        for (let i = 0; i < steps; i++) {
          refW = Math.fround(refW + baseStep);
          const corrupted = leakFrac > 0 && ((i * 37) % 1000) < leakFrac * 1000;
          const signedStep = corrupted ? Math.fround(-baseStep) : baseStep;
          if (q.id === "narrow_rtn") {
            simW = toNarrowRtn(simW + signedStep);
          } else if (q.id === "narrow_sr") {
            rng ^= rng << 13;
            rng ^= rng >>> 17;
            rng ^= rng << 5;
            f32Arr[0] = simW + signedStep;
            const u = (u32Arr[0] + (rng & 0xffff)) >>> 0;
            u32Arr[0] = (u & 0xffff0000) >>> 0;
            simW = f32Arr[0];
          } else {
            simW = Math.fround(simW + signedStep);
          }
        }

        const refDelta = refW - 1.0;
        const simDelta = simW - 1.0;
        const relErrPct = refDelta > 1e-12 ? (Math.abs(simDelta - refDelta) / refDelta) * 100.0 : 0.0;
        const stalled = q.id === "narrow_rtn" && Math.abs(simDelta) < 1e-9;
        const readoutVal = toNarrowRtn(simW);

        clear(simKpis);
        [
          [stalled ? "0.0000 (STALLED)" : `+${simDelta.toFixed(4)}`, "Simulated Weight Delta", `Exact reference: +${refDelta.toFixed(4)}`],
          [`${relErrPct.toFixed(2)}%`, "Relative Error vs Wide Ref", q.id === "wide_master" && leakFrac === 0 ? "Bit-exact master accumulation" : "Quantization / straggler drift"],
          [`${(g.acc_pct || 0).toFixed(1)}%`, "Online Continual Accuracy", `${(g.leak_pct || 0).toFixed(1)}% straggler leak · ${(g.fp_pct || 0).toFixed(1)}% FP`],
          [leakFrac === 0 ? "0 LEAKS (SAFE)" : "RACE LEAK", "Equal-TS Veto Check", sp ? sp.label.split("(")[0].trim() : "Veto Check"],
        ].forEach(([val, lbl, sub]) => {
          const card = el("div", "doc-metric-card");
          card.appendChild(el("div", "doc-metric-val", val));
          card.appendChild(el("div", "doc-metric-lbl", lbl));
          card.appendChild(el("div", "doc-metric-sub", sub));
          simKpis.appendChild(card);
        });

        clear(simWarns);
        if (stalled) {
          simWarns.appendChild(el("div", "doc-qcalc-warn", `PRECISION STAGNATION DETECTED: At eta=${lr}, naive narrow round-to-nearest rounds every update back to 1.0000 (0.0000 weight delta over ${steps} steps). Switch to Wide Master Accumulation to restore 0.00% drift.`));
        }
        if (g.warn) {
          simWarns.appendChild(el("div", "doc-qcalc-warn", `CAUSAL GUARD ALERT: ${g.warn}`));
        }
        if (sp) {
          simWarns.appendChild(el("div", "doc-qcalc-warn", `TURNKEY VETO RESULT (${sp.label}): ${leakFrac === 0 ? sp.veto_msg : sp.leak_msg}`));
        }

        clear(simTbody);
        [
          ["Weight Before → After (Master / Quantized Readout)", `1.0000 → ${simW.toFixed(5)} (readout ${readoutVal.toFixed(4)})`],
          ["Exact FP32 Reference Final Weight", `${refW.toFixed(5)} (+${refDelta.toFixed(5)} over ${steps} steps)`],
          ["Causal Guard Policy", g.label],
          ["Weight Accumulation Mode", q.label],
        ].forEach(([k, val]) => {
          const tr = document.createElement("tr");
          tr.appendChild(el("td", "", k));
          tr.appendChild(el("td", "", val));
          simTbody.appendChild(tr);
        });
      };

      [guardSel, quantSel, lrSel, stepsInp, subSel].forEach((c) => {
        c.addEventListener("change", runSim);
        c.addEventListener("input", runSim);
      });

      panelSim.appendChild(simGrid);
      panelSim.appendChild(simKpis);
      panelSim.appendChild(simWarns);
      panelSim.appendChild(simTblWrap);

      const setTab = (mode) => {
        const isAdv = mode === "adv";
        tabAdv.classList.toggle("is-active", isAdv);
        tabAdv.setAttribute("aria-selected", String(isAdv));
        tabSim.classList.toggle("is-active", !isAdv);
        tabSim.setAttribute("aria-selected", String(!isAdv));
        panelAdv.hidden = !isAdv;
        panelSim.hidden = isAdv;
        if (isAdv) recalcAdv(); else runSim();
      };
      tabAdv.addEventListener("click", () => setTab("adv"));
      tabSim.addEventListener("click", () => setTab("sim"));

      box.appendChild(tabBar);
      box.appendChild(panelAdv);
      box.appendChild(panelSim);
      recalcAdv();
      return box;
    }
    if (t === "figure") {
      const url = visualUrlMap.get(blk.visual_id);
      const vMeta = visualMetaMap.get(blk.visual_id);
      if (!url) return el("div", "");
      const fig = el("figure", "doc-figure");
      const btn = el("button", "doc-figure-btn");
      btn.type = "button";
      btn.setAttribute("aria-label", `Expand ${vMeta ? vMeta.title : blk.visual_id}`);
      const img = document.createElement("img");
      img.src = url;
      img.alt = (vMeta && vMeta.title) || blk.caption || "Diagram";
      img.loading = "lazy";
      btn.appendChild(img);
      btn.addEventListener("click", () => openLightbox((vMeta && vMeta.title) || "Figure", blk.caption || (vMeta && vMeta.caption) || "", url));
      fig.appendChild(btn);
      fig.appendChild(el("figcaption", "", blk.caption || (vMeta && vMeta.caption) || ""));
      return fig;
    }
    if (t === "visual_gallery") {
      const vis = (currentBriefing && currentBriefing.visuals) || {};
      const items = vis[blk.kind] || [];
      const grid = el("div", "doc-gallery-grid");
      items.forEach((item) => {
        const url = visualUrlMap.get(item.id);
        if (!url) return;
        const fig = el("figure", "doc-gallery-card");
        const btn = el("button", "doc-figure-btn");
        btn.type = "button";
        btn.setAttribute("aria-label", `Expand ${item.title}`);
        const img = document.createElement("img");
        img.src = url;
        img.alt = item.title;
        img.loading = "lazy";
        btn.appendChild(img);
        btn.addEventListener("click", () => openLightbox(item.title, item.caption, url));
        fig.appendChild(btn);
        const cap = document.createElement("figcaption");
        cap.appendChild(el("strong", "", item.title));
        cap.appendChild(el("p", "", item.caption));
        fig.appendChild(cap);
        grid.appendChild(fig);
      });
      return grid;
    }
    if (t === "b2b_simulator") {
      const verticals = Array.isArray(blk.verticals) ? blk.verticals : [];
      const wrap = el("div", "doc-b2b-sim");
      if (!verticals.length) return wrap;

      let selIdx = 0;
      let motion = "push";
      const fmtUsd = (n) => `$${Math.round(Number(n) || 0).toLocaleString("en-US")}`;

      const bar = el("div", "doc-b2b-bar");
      const vSel = document.createElement("select");
      vSel.className = "doc-b2b-select";
      vSel.setAttribute("aria-label", "Select product vertical");
      verticals.forEach((v, idx) => {
        vSel.appendChild(new Option(`${v.sku} · ${v.name} (${v.sector})`, String(idx)));
      });
      bar.appendChild(vSel);

      const mGroup = el("div", "doc-b2b-motions");
      const mBtns = [];
      [
        ["push", "Push (Outbound)"],
        ["pull", "Pull (Inbound/RFP)"],
        ["hybrid", "Hybrid Co-Sell"],
      ].forEach(([mk, ml]) => {
        const b = el("button", `doc-b2b-mbtn${mk === motion ? " is-active" : ""}`, ml);
        b.type = "button";
        b.addEventListener("click", () => {
          motion = mk;
          mBtns.forEach((x) => x.classList.toggle("is-active", x === b));
          renderBody();
        });
        mBtns.push(b);
        mGroup.appendChild(b);
      });
      bar.appendChild(mGroup);

      const expBtn = el("button", "doc-b2b-mbtn", "Expand All 8");
      expBtn.type = "button";
      expBtn.addEventListener("click", () => {
        stageHost.querySelectorAll("details.doc-b2b-stage").forEach((d) => { d.open = true; });
      });
      bar.appendChild(expBtn);

      const dlBtn = el("button", "doc-b2b-mbtn is-active", "Export .md");
      dlBtn.type = "button";
      bar.appendChild(dlBtn);
      wrap.appendChild(bar);

      const stageHost = el("div", "doc-b2b-host");
      wrap.appendChild(stageHost);

      const renderBody = () => {
        clear(stageHost);
        const item = verticals[selIdx] || verticals[0];
        const sc = (item.scenarios && (item.scenarios[motion] || item.scenarios.push)) || null;
        if (!sc) return;

        dlBtn.onclick = () => {
          const lines = [`# ${sc.title}`, "", `> ${sc.simulation_badge}`, `> Motion: ${sc.motion.label}`, ""];
          (sc.stages || []).forEach((st) => {
            lines.push(`## Stage ${st.stage} · ${st.title} (${st.window})`);
            lines.push(`Owner: ${st.owner} — ${st.goal}`);
            (st.operator_actions || []).forEach((a) => lines.push(`- [ ] ${a}`));
            lines.push(`Exit Gate: ${st.exit_gate}`);
            lines.push(`Trigger: ${st.commercial_trigger}`);
            lines.push("");
          });
          const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `alphasort_b2b_${item.slug}_${motion}.md`;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 250);
        };

        stageHost.appendChild(el("div", "doc-b2b-banner", sc.simulation_badge));
        stageHost.appendChild(el("h3", "doc-b2b-title", sc.title));
        stageHost.appendChild(el("p", "doc-p", `${sc.motion.short_label} Posture: ${sc.motion.operator_posture}`));
        stageHost.appendChild(el("div", "doc-b2b-safety", `Strict Safety Boundary: ${sc.safety_boundary}`));

        const econ = sc.economics || {};
        const kpiGrid = el("div", "doc-b2b-kpis");
        [
          [fmtUsd(econ.entry_pilot_usd), "90-Day Pilot (100% Credit)"],
          [`${fmtUsd(econ.target_yr1_acv_usd)}/yr`, "Target Year-1 ACV"],
          [fmtUsd(econ.turnkey_hw_usd), "Est. Turnkey HW"],
          [fmtUsd(econ.yr3_expansion_pot_usd), `Yr-3 Pool (${econ.sales_cycle_days}d)`],
        ].forEach(([v, l]) => {
          const k = el("div", "doc-b2b-kpi");
          k.appendChild(el("strong", "", v));
          k.appendChild(el("span", "", l));
          kpiGrid.appendChild(k);
        });
        stageHost.appendChild(kpiGrid);

        // Cashflow table
        const cfDet = el("details", "doc-b2b-stage");
        cfDet.open = true;
        const cfSum = el("summary");
        cfSum.appendChild(el("span", "", "Simulated Milestone Cash-Flow Schedule (M1 → M5)"));
        cfSum.appendChild(el("span", "doc-b2b-win", "Unit Economics"));
        cfDet.appendChild(cfSum);
        const cfB = el("div", "doc-b2b-sbody");
        const tbl = el("table", "doc-table");
        const th = document.createElement("thead");
        const hr = document.createElement("tr");
        ["Milestone", "Window", "Simulated $", "Trigger"].forEach((c) => hr.appendChild(el("th", "", c)));
        th.appendChild(hr);
        tbl.appendChild(th);
        const tb = document.createElement("tbody");
        (econ.cashflow_schedule || []).forEach((r) => {
          const tr = document.createElement("tr");
          tr.appendChild(el("td", "", r.milestone));
          tr.appendChild(el("td", "", r.timing));
          tr.appendChild(el("td", "", fmtUsd(r.cash_in_usd)));
          tr.appendChild(el("td", "", r.event));
          tb.appendChild(tr);
        });
        tbl.appendChild(tb);
        cfB.appendChild(tbl);
        cfDet.appendChild(cfB);
        stageHost.appendChild(cfDet);

        (sc.stages || []).forEach((st) => {
          const det = el("details", "doc-b2b-stage");
          if (st.stage === 1) det.open = true;
          const sum = el("summary");
          sum.appendChild(el("span", "", `Stage ${st.stage} · ${st.title}`));
          sum.appendChild(el("span", "doc-b2b-win", st.window));
          det.appendChild(sum);
          const sb = el("div", "doc-b2b-sbody");
          sb.appendChild(el("p", "doc-p", `Owner: ${st.owner} — ${st.goal}`));
          sb.appendChild(el("div", "doc-b2b-sub", "Execution Runbook"));
          const ul = el("ul", "doc-b2b-ul");
          (st.operator_actions || []).forEach((a) => ul.appendChild(el("li", "", a)));
          sb.appendChild(ul);
          sb.appendChild(el("div", "doc-b2b-sub", "Tangible Deliverables"));
          const dl = el("ul", "doc-b2b-ul");
          (st.deliverables || []).forEach((d) => dl.appendChild(el("li", "", d)));
          sb.appendChild(dl);
          sb.appendChild(el("div", "doc-b2b-gate", `Exit Gate: ${st.exit_gate}`));
          sb.appendChild(el("div", "doc-b2b-trig", `Commercial Trigger: ${st.commercial_trigger}`));
          det.appendChild(sb);
          stageHost.appendChild(det);
        });

        const exDet = el("details", "doc-b2b-stage");
        const exSum = el("summary");
        exSum.appendChild(el("span", "", "Exhibit A: Burn-In Acceptance Gates & Buyer Committee"));
        exSum.appendChild(el("span", "doc-b2b-win", `${(sc.acceptance_criteria || []).length} gates`));
        exDet.appendChild(exSum);
        const exB = el("div", "doc-b2b-sbody");
        exB.appendChild(el("div", "doc-b2b-sub", "Buyer Committee"));
        const bu = el("ul", "doc-b2b-ul");
        (sc.buyer_committee || []).forEach((b) => bu.appendChild(el("li", "", b)));
        exB.appendChild(bu);
        exB.appendChild(el("div", "doc-b2b-sub", "Acceptance Criteria"));
        const au = el("ul", "doc-b2b-ul");
        (sc.acceptance_criteria || []).forEach((ac) => au.appendChild(el("li", "", ac)));
        exB.appendChild(au);
        exDet.appendChild(exB);
        stageHost.appendChild(exDet);
      };

      vSel.addEventListener("change", () => {
        selIdx = Number(vSel.value) || 0;
        renderBody();
      });
      renderBody();
      return wrap;
    }
    return el("div", "");
  };

  const mountDocs = (wasm, briefing, meta) => {
    cleanup();
    currentBriefing = briefing;
    currentMeta = meta;
    currentWasm = wasm;
    if (wasm && typeof wasm.init === "function") wasm.init();

    // Hydrate decrypted visuals into in-memory Blob URLs
    const vis = briefing.visuals || {};
    [
      ...(vis.diagrams || []),
      ...(vis.tt_damned_diagrams || []),
      ...(vis.corporate_diagrams || []),
      ...(vis.charts || []),
    ].forEach((item) => {
      if (item && item.id && item.b64) {
        visualUrlMap.set(item.id, b64ToBlobUrl(item.b64, item.mime || "image/png"));
        visualMetaMap.set(item.id, item);
      }
    });

    // Hydrate top brand & NDA metadata
    const brand = briefing.brand || {};
    if (brandProduct) brandProduct.textContent = brand.product || "Protocol Docs";
    if (versionPill) versionPill.textContent = brand.version || "v1.2";
    if (briefing.title) document.title = `${briefing.title} — alphasort NDA`;

    if (sessionInline) {
      clear(sessionInline);
      sessionInline.appendChild(document.createTextNode("NDA "));
      sessionInline.appendChild(el("strong", "", meta.nda_id || "Verified"));
    }

    if (watermarkMeta) {
      clear(watermarkMeta);
      [
        ["NDA:", meta.nda_id],
        ["Licensee:", `${meta.licensee} (${meta.role || "NDA"})`],
        ["Expires:", String(meta.expires_at || "").slice(0, 10)],
        ["Brand:", brand.org || "alphasort"],
      ].forEach(([k, v]) => {
        const sp = document.createElement("span");
        sp.appendChild(document.createTextNode(`${k} `));
        sp.appendChild(el("strong", "", v));
        watermarkMeta.appendChild(sp);
      });
    }

    if (legalBox) {
      clear(legalBox);
      legalBox.appendChild(el("strong", "", "Confidentiality Notice: "));
      legalBox.appendChild(document.createTextNode(briefing.legal_note || ""));
    }

    const tabs = briefing.tabs || [];
    const pages = briefing.pages || [];
    const pageById = new Map(pages.map((p) => [p.id, p]));

    // Cross-NDA vault links in sidebar footer
    if (sidebarVaults) {
      clear(sidebarVaults);
      const navLabels = briefing.nav_labels || {};
      const scopes = Array.isArray(meta.scopes) ? meta.scopes : [];
      const links = [
        ["wiki", "../wiki/"],
        ["protocol", "../protocol/"],
        ["gateway", "../gateway/"],
        ["harness", "../harness/"],
        ["portfolio", "../verticals/"],
        ["field-ops", "../field-ops/"],
      ].filter(([sc]) => scopes.includes(sc));
      if (links.length) {
        sidebarVaults.appendChild(el("div", "doc-nav-group-title", "Authorized NDA Portals"));
        links.forEach(([sc, href]) => {
          const a = el("a", "doc-vault-link");
          a.href = href;
          a.appendChild(el("span", "", navLabels[sc] || sc));
          a.appendChild(el("span", "", "↗"));
          sidebarVaults.appendChild(a);
        });
      }
    }

    const renderSidebar = (tabId) => {
      if (!sidebarNav) return;
      clear(sidebarNav);
      const tabPages = pages.filter((p) => p.tab === tabId);
      const groups = [];
      const groupMap = new Map();
      tabPages.forEach((p) => {
        const g = p.group || "Documentation";
        if (!groupMap.has(g)) {
          groupMap.set(g, []);
          groups.push(g);
        }
        groupMap.get(g).push(p);
      });

      groups.forEach((gName) => {
        const sec = el("div", "doc-nav-group");
        sec.appendChild(el("div", "doc-nav-group-title", gName));
        const ul = el("ul", "doc-nav-list");
        groupMap.get(gName).forEach((pg) => {
          const li = document.createElement("li");
          const btn = el("button", pg.id === activePageId ? "doc-nav-btn is-active" : "doc-nav-btn", pg.navTitle || pg.title);
          btn.type = "button";
          if (pg.id === activePageId) btn.setAttribute("aria-current", "page");
          btn.addEventListener("click", () => {
            navigateToPage(pg.id);
            if (sidebar) sidebar.classList.remove("is-open");
            if (mobileNavBtn) mobileNavBtn.setAttribute("aria-expanded", "false");
          });
          li.appendChild(btn);
          ul.appendChild(li);
        });
        sec.appendChild(ul);
        sidebarNav.appendChild(sec);
      });
    };

    const renderTopTabs = () => {
      if (!topTabsWrap) return;
      clear(topTabsWrap);
      tabs.forEach((t) => {
        const btn = el("button", t.id === activeTabId ? "doc-top-tab is-active" : "doc-top-tab", t.label);
        btn.type = "button";
        btn.setAttribute("data-doc-tab", t.id);
        btn.setAttribute("aria-pressed", String(t.id === activeTabId));
        btn.addEventListener("click", () => {
          navigateToPage(t.defaultPage || (pages.find((p) => p.tab === t.id) || {}).id);
        });
        topTabsWrap.appendChild(btn);
      });
    };

    const navigateToPage = (pageId, sectionAnchor) => {
      stopAllViz();
      const pg = pageById.get(pageId) || pages[0];
      if (!pg) return;
      activePageId = pg.id;
      activeTabId = pg.tab;
      renderTopTabs();
      renderSidebar(activeTabId);

      if (articleBody) {
        clear(articleBody);

        const header = el("div", "doc-page-header");
        if (pg.kicker) header.appendChild(el("p", "doc-page-kicker", pg.kicker));
        const h1 = el("h1", "doc-page-title");
        appendRichText(h1, pg.title);
        header.appendChild(h1);
        if (pg.lead) {
          const leadEl = el("p", "doc-page-lead");
          appendRichText(leadEl, pg.lead);
          header.appendChild(leadEl);
        }
        if (Array.isArray(pg.badges) && pg.badges.length) {
          const bRow = el("div", "doc-page-badges");
          pg.badges.forEach((b) => bRow.appendChild(el("span", "doc-pill", b)));
          header.appendChild(bRow);
        }
        articleBody.appendChild(header);

        // Sections
        const sections = pg.sections || [];
        sections.forEach((sec) => {
          const sEl = el("section", "doc-section");
          sEl.id = `sec-${sec.id}`;
          const hTag = sec.level === 3 ? "h3" : "h2";
          const hEl = el(hTag, "doc-section-heading");
          const hSpan = el("span", "");
          appendRichText(hSpan, sec.title);
          hEl.appendChild(hSpan);
          if (hTag === "h2") {
            const anchorBtn = el("button", "doc-heading-anchor", "#");
            anchorBtn.type = "button";
            anchorBtn.title = "Copy link to section";
            anchorBtn.setAttribute("aria-label", `Copy link to ${stripRichMarkers(sec.title)}`);
            anchorBtn.addEventListener("click", async () => {
              const deepHash = `#page=${encodeURIComponent(pg.id)}&sec=${encodeURIComponent(sec.id)}`;
              const deepUrl = `${window.location.origin}${window.location.pathname}${deepHash}`;
              try {
                await navigator.clipboard.writeText(deepUrl);
                anchorBtn.textContent = "✓";
                window.setTimeout(() => { anchorBtn.textContent = "#"; }, 1400);
              } catch (_e) {
                try { window.history.replaceState(null, "", deepHash); } catch (_e2) { /* ignore */ }
              }
            });
            hEl.appendChild(anchorBtn);
          }
          sEl.appendChild(hEl);
          (sec.blocks || []).forEach((blk) => {
            sEl.appendChild(renderBlock(blk, navigateToPage));
          });
          articleBody.appendChild(sEl);
        });

        // Prev / Next Page Pager
        const idx = pages.findIndex((p) => p.id === pg.id);
        const pager = el("nav", "doc-pager");
        pager.setAttribute("aria-label", "Page pagination");
        if (idx > 0) {
          const prev = pages[idx - 1];
          const bPrev = el("button", "doc-pager-btn");
          bPrev.type = "button";
          bPrev.appendChild(el("span", "doc-pager-dir", "← Previous"));
          bPrev.appendChild(el("span", "doc-pager-title", prev.navTitle || prev.title));
          bPrev.addEventListener("click", () => navigateToPage(prev.id));
          pager.appendChild(bPrev);
        } else {
          pager.appendChild(el("div", ""));
        }
        if (idx >= 0 && idx < pages.length - 1) {
          const next = pages[idx + 1];
          const bNext = el("button", "doc-pager-btn is-next");
          bNext.type = "button";
          bNext.appendChild(el("span", "doc-pager-dir", "Next →"));
          bNext.appendChild(el("span", "doc-pager-title", next.navTitle || next.title));
          bNext.addEventListener("click", () => navigateToPage(next.id));
          pager.appendChild(bNext);
        }
        articleBody.appendChild(pager);

        // Build Right Table of Contents
        if (tocList) {
          clear(tocList);
          sections.forEach((sec, sIdx) => {
            const li = document.createElement("li");
            const a = el("a", sIdx === 0 ? "doc-toc-link is-active" : "doc-toc-link", stripRichMarkers(sec.title));
            a.href = `#sec-${sec.id}`;
            a.setAttribute("data-toc-target", `sec-${sec.id}`);
            li.appendChild(a);
            tocList.appendChild(li);
          });
        }
      }

      if (sectionAnchor) {
        try { window.history.replaceState(null, "", `#page=${encodeURIComponent(pg.id)}&sec=${encodeURIComponent(sectionAnchor)}`); } catch (_e) { /* ignore */ }
        const target = document.getElementById(`sec-${sectionAnchor}`);
        if (target) {
          target.scrollIntoView({ behavior: "smooth" });
          return;
        }
      } else {
        try { window.history.replaceState(null, "", `#page=${encodeURIComponent(pg.id)}`); } catch (_e) { /* ignore */ }
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    };

    // Scroll spy for Right TOC
    scrollHandler = () => {
      if (!tocList) return;
      const links = Array.from(tocList.querySelectorAll("[data-toc-target]"));
      if (!links.length) return;
      let activeId = links[0].getAttribute("data-toc-target");
      for (const lnk of links) {
        const targetId = lnk.getAttribute("data-toc-target");
        const node = document.getElementById(targetId);
        if (node && node.getBoundingClientRect().top <= 150) {
          activeId = targetId;
        }
      }
      links.forEach((lnk) => lnk.classList.toggle("is-active", lnk.getAttribute("data-toc-target") === activeId));
    };
    window.addEventListener("scroll", scrollHandler, { passive: true });

    // Full-Text Search Modal (Ctrl+K / Cmd+K / '/')
    const searchIndex = [];
    pages.forEach((pg) => {
      const tabObj = tabs.find((t) => t.id === pg.tab);
      const tabLabel = tabObj ? tabObj.label : pg.tab;
      searchIndex.push({
        pageId: pg.id,
        sectionId: "",
        meta: `${tabLabel} · ${pg.group}`,
        title: pg.title,
        snippet: pg.lead || "",
        haystack: `${pg.title} ${pg.lead} ${pg.group} ${(pg.badges || []).join(" ")}`.toLowerCase(),
      });
      (pg.sections || []).forEach((sec) => {
        const bodyText = (sec.blocks || [])
          .map((b) => {
            const parts = [b.text, b.body, b.title];
            (b.items || []).forEach((i) => parts.push(i.lead || "", i.title || "", i.name || "", i.body || "", i.desc || ""));
            (b.rows || []).forEach((r) => parts.push(Array.isArray(r) ? r.join(" ") : (r.cells || []).join(" ")));
            return parts.join(" ");
          })
          .join(" ");
        searchIndex.push({
          pageId: pg.id,
          sectionId: sec.id,
          meta: `${tabLabel} · ${pg.navTitle || pg.title}`,
          title: sec.title,
          snippet: bodyText.replace(/[`*]/g, "").slice(0, 140),
          haystack: `${sec.title} ${bodyText}`.toLowerCase(),
        });
      });
    });

    let activeSearchIdx = 0;
    let activeSearchButtons = [];

    const syncSearchHighlight = () => {
      activeSearchButtons.forEach((b, i) => {
        b.classList.toggle("is-selected", i === activeSearchIdx);
        if (i === activeSearchIdx) b.scrollIntoView({ block: "nearest" });
      });
    };

    const renderSearchResults = (query) => {
      if (!searchResults) return;
      clear(searchResults);
      activeSearchButtons = [];
      activeSearchIdx = 0;
      const q = String(query || "").trim().toLowerCase();
      const matches = (q
        ? searchIndex.filter((it) => it.haystack.includes(q))
        : searchIndex.filter((it) => !it.sectionId)
      ).slice(0, 16);

      if (!matches.length) {
        searchResults.appendChild(el("p", "doc-p", `No documentation matches for "${query}".`));
        return;
      }
      searchResults.appendChild(el("div", "doc-search-count", `${matches.length} matching topic${matches.length === 1 ? "" : "s"} across ${pages.length} encrypted pages (↑/↓ Enter)`));
      matches.forEach((it, idx) => {
        const btn = el("button", idx === 0 ? "doc-search-item is-selected" : "doc-search-item");
        btn.type = "button";
        btn.appendChild(el("span", "doc-search-item-meta", it.meta));
        btn.appendChild(el("span", "doc-search-item-title", stripRichMarkers(it.title)));
        if (it.snippet) btn.appendChild(el("span", "doc-search-item-snippet", it.snippet));
        btn.addEventListener("click", () => {
          if (searchDialog) searchDialog.close();
          navigateToPage(it.pageId, it.sectionId);
        });
        searchResults.appendChild(btn);
        activeSearchButtons.push(btn);
      });
    };

    const openSearch = () => {
      if (!searchDialog) return;
      if (typeof searchDialog.showModal === "function") searchDialog.showModal();
      if (searchInput) {
        searchInput.value = "";
        searchInput.focus();
      }
      renderSearchResults("");
    };

    if (searchTrigger) searchTrigger.onclick = openSearch;
    if (searchInput) {
      searchInput.oninput = () => renderSearchResults(searchInput.value);
      searchInput.onkeydown = (e) => {
        if (!activeSearchButtons.length) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          activeSearchIdx = (activeSearchIdx + 1) % activeSearchButtons.length;
          syncSearchHighlight();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          activeSearchIdx = (activeSearchIdx - 1 + activeSearchButtons.length) % activeSearchButtons.length;
          syncSearchHighlight();
        } else if (e.key === "Enter") {
          e.preventDefault();
          activeSearchButtons[activeSearchIdx].click();
        }
      };
    }

    keydownHandler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      } else if (e.key === "/" && document.activeElement && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", keydownHandler);

    // Forensic-watermarked Markdown Export
    if (exportBtn) {
      exportBtn.onclick = () => {
        const lines = [
          `# ${briefing.title}`,
          "",
          `> **WATERMARK:** ${meta.watermark || meta.nda_id}`,
          `> **NDA ID:** ${meta.nda_id} | **Licensee:** ${meta.licensee} | **Expires:** ${meta.expires_at}`,
          `> **Generated:** ${new Date().toISOString()}`,
          "",
        ];
        pages.forEach((pg) => {
          lines.push(`## ${pg.title}`, "", pg.lead || "", "");
          (pg.sections || []).forEach((sec) => {
            lines.push(`### ${sec.title}`, "");
            (sec.blocks || []).forEach((b) => {
              if (b.type === "p" && b.text) lines.push(b.text, "");
              if (b.type === "callout") {
                const prefix = b.variant === "lay" ? "Plain English — " : "";
                lines.push(`> **${prefix}${b.title}:** ${b.body}`, "");
              }
              if (b.type === "metrics") {
                (b.items || []).forEach((it) => lines.push(`- **${it.val}** — ${it.lbl}${it.sub ? ` (${it.sub})` : ""}`));
                lines.push("");
              }
              if (b.type === "list") {
                (b.items || []).forEach((it) => lines.push(`- **${it.lead}:** ${it.body}`));
                lines.push("");
              }
              if (b.type === "steps") {
                (b.items || []).forEach((st, si) => lines.push(`${si + 1}. **${st.title}:** ${st.body || ""}`));
                lines.push("");
              }
              if (b.type === "accordion") {
                (b.items || []).forEach((it) => lines.push(`- **${it.title}:** ${it.body || ""}`));
                lines.push("");
              }
              if (b.type === "table" || b.type === "filter_table") {
                const hdrs = b.headers || [];
                if (hdrs.length) {
                  lines.push(`| ${hdrs.join(" | ")} |`, `| ${hdrs.map(() => "---").join(" | ")} |`);
                  (b.rows || []).forEach((r) => {
                    const cells = Array.isArray(r) ? r : (r.cells || []);
                    lines.push(`| ${cells.map((c) => String(c).replace(/\|/g, "\\|")).join(" | ")} |`);
                  });
                  lines.push("");
                }
              }
            });
          });
        });
        const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `alphasort-mcp-docs-${meta.nda_id}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
    }

    if (printBtn) printBtn.onclick = () => window.print();

    // Land on deep-linked #page=... if present, else default overview page
    const safeDecode = (s) => {
      try { return decodeURIComponent(s); } catch (_e) { return ""; }
    };
    const parseHashTarget = () => {
      const h = window.location.hash || "";
      let pid = "";
      let sec = "";
      const pm = h.match(/(?:^#|&)page=([^&]+)/i);
      if (pm) {
        const candidate = safeDecode(pm[1]);
        if (pageById.has(candidate)) pid = candidate;
      }
      const sm = h.match(/(?:^#|&)sec=([^&]+)/i);
      if (sm) sec = safeDecode(sm[1]);
      return { pid, sec };
    };
    const initial = parseHashTarget();
    const initPage = initial.pid || (tabs[0] && tabs[0].defaultPage) || (pages[0] && pages[0].id);
    navigateToPage(initPage, initial.sec);

    hashchangeHandler = () => {
      const target = parseHashTarget();
      if (target.pid && (target.pid !== activePageId || target.sec)) {
        navigateToPage(target.pid, target.sec);
      }
    };
    window.addEventListener("hashchange", hashchangeHandler);
  };

  const attemptUnlock = async (rawToken, isAuto) => {
    if (!vault) return;
    if (unlockBtn) unlockBtn.disabled = true;
    try {
      const res = await vault.unlockVertical({
        token: rawToken,
        slug: pageSlug,
        basePath: "../",
        authEndpoint: cfg.ndaAuthEndpoint || "",
        onProgress: (m) => setGateStatus(m, false),
      });
      if (gateSection) gateSection.hidden = true;
      if (workbench) workbench.hidden = false;
      if (topTabsBar) topTabsBar.hidden = false;
      if (searchTrigger) searchTrigger.hidden = false;
      if (statusPill) {
        statusPill.textContent = `NDA Verified · ${res.meta.nda_id}`;
        statusPill.className = "doc-pill doc-pill-unlocked";
      }
      setGateStatus("", false);
      mountDocs(res.wasm, res.briefing, res.meta);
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
        setGateStatus("Enter your mutual NDA token to decrypt the protocol documentation vault.", true);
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
