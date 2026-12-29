/* alphasort Encrypted Knowledge Wiki Controller (Client-Side AES-256-GCM + Interactive Canvas Graph) */
(() => {
  "use strict";

  const SLUG = "wiki";
  const THEME_KEY = "alphasort_theme_v1";
  const WIKILINK_RE = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

  const $ = (id) => document.getElementById(id);

  let state = {
    data: null,
    meta: null,
    byId: new Map(),
    catById: new Map(),
    activeArticleId: "",
    activeCategory: "all",
    sidebarQuery: "",
    viewMode: "article", // "article" | "graph" | "index"
    hiddenGraphCats: new Set(),
    egoOnly: false,
    cam: { x: 0, y: 0, scale: 1 },
    dragging: false,
    dragStart: { x: 0, y: 0, cx: 0, cy: 0 },
    hoverNodeId: "",
    searchIdx: 0,
    searchMatches: [],
    miniNodes: [],
    tracePath: [],
    traceEdgeKeys: new Set()
  };

  /* ── Theme toggle ──────────────────────────────────────────────────────── */
  const applyTheme = (theme) => {
    const t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    const btn = $("themeToggleBtn");
    if (btn) {
      btn.setAttribute("aria-pressed", String(t === "light"));
      btn.setAttribute("aria-label", t === "light" ? "Switch to dark mode" : "Switch to light mode");
    }
    if (state.data) {
      drawMiniGraph();
      if (state.viewMode === "graph") drawFullGraph();
    }
  };

  try {
    applyTheme(window.localStorage.getItem(THEME_KEY) || "dark");
  } catch (_e) {
    applyTheme("dark");
  }

  const themeBtn = $("themeToggleBtn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      try { window.localStorage.setItem(THEME_KEY, next); } catch (_e) { /* ignore */ }
      applyTheme(next);
    });
  }

  /* ── Safe DOM helpers (zero innerHTML on untrusted content) ────────────── */
  const clearEl = (el) => {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  };

  const makeEl = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const safeHref = (raw) => {
    const s = String(raw || "").trim();
    if (/^(?:\.\.?\/|\/|#|https:\/\/)/i.test(s)) return s;
    return "#";
  };

  const TOKEN_REDACT_RE = /AS-NDA-[A-Z0-9-]{8,}/gi;

  const appendRichInline = (parent, text) => {
    // Parse [[id|label]], **bold**, and `code` strictly into DOM nodes
    const tokenRe = /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|\*\*[^*]+\*\*|`[^`]+`)/g;
    let last = 0;
    let m;
    while ((m = tokenRe.exec(text)) !== null) {
      if (m.index > last) {
        parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      }
      const tok = m[0];
      if (tok.startsWith("[[")) {
        const inner = tok.slice(2, -2);
        const parts = inner.split("|");
        const targetId = parts[0].trim();
        const art = state.byId.get(targetId);
        const label = (parts[1] ? parts[1].trim() : (art ? art.title : targetId));
        if (art) {
          const btn = makeEl("button", "wikilink", label);
          btn.type = "button";
          btn.addEventListener("click", () => openArticle(art.id));
          parent.appendChild(btn);
        } else {
          parent.appendChild(document.createTextNode(label));
        }
      } else if (tok.startsWith("**")) {
        parent.appendChild(makeEl("strong", "", tok.slice(2, -2)));
      } else if (tok.startsWith("`")) {
        parent.appendChild(makeEl("code", "", tok.slice(1, -1)));
      }
      last = m.index + tok.length;
    }
    if (last < text.length) {
      parent.appendChild(document.createTextNode(text.slice(last)));
    }
  };

  /* ── View mode switcher ────────────────────────────────────────────────── */
  const setViewMode = (mode, pushHash = true) => {
    state.viewMode = mode;
    $("wikiArticleView").hidden = mode !== "article";
    $("wikiGraphView").hidden = mode !== "graph";
    $("wikiIndexView").hidden = mode !== "index";
    $("modeArticleBtn").classList.toggle("is-active", mode === "article");
    $("modeGraphBtn").classList.toggle("is-active", mode === "graph");
    $("modeIndexBtn").classList.toggle("is-active", mode === "index");

    if (mode === "graph") {
      window.requestAnimationFrame(() => drawFullGraph());
      if (pushHash) setCleanHash("graph");
    } else if (mode === "index") {
      renderAlphaIndex();
      if (pushHash) setCleanHash("index");
    } else if (state.activeArticleId && pushHash) {
      setCleanHash(`article=${encodeURIComponent(state.activeArticleId)}`);
    }
  };

  const setCleanHash = (fragment, push = true) => {
    try {
      const next = `#${fragment}`;
      if (window.location.hash === next) return;
      if (push) window.history.pushState({ fragment }, "", next);
      else window.history.replaceState({ fragment }, "", next);
    } catch (_e) { /* ignore */ }
  };

  const renderMarkdownBlock = (secEl, rawBody) => {
    const lines = String(rawBody || "").split("\n");
    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) { i += 1; continue; }
      // Detect GitHub-style pipe-delimited Markdown table
      if (trimmed.startsWith("|") && i + 1 < lines.length && /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())) {
        const parseRow = (rowStr) => rowStr.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
        const headers = parseRow(trimmed);
        i += 2;
        const wrap = makeEl("div", "wiki-table-wrap");
        const table = makeEl("table", "wiki-table");
        const thead = document.createElement("thead");
        const trH = document.createElement("tr");
        headers.forEach((hText) => {
          const th = document.createElement("th");
          appendRichInline(th, hText);
          trH.appendChild(th);
        });
        thead.appendChild(trH);
        table.appendChild(thead);
        const tbody = document.createElement("tbody");
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          const cells = parseRow(lines[i].trim());
          const tr = document.createElement("tr");
          headers.forEach((_h, ci) => {
            const td = document.createElement("td");
            appendRichInline(td, cells[ci] || "");
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
          i += 1;
        }
        table.appendChild(tbody);
        wrap.appendChild(table);
        secEl.appendChild(wrap);
        continue;
      }
      const p = makeEl("p");
      appendRichInline(p, trimmed);
      secEl.appendChild(p);
      i += 1;
    }
  };

  /* ── Sidebar rendering ─────────────────────────────────────────────────── */
  const renderCatChips = () => {
    const wrap = $("wikiCatChips");
    clearEl(wrap);
    const allBtn = makeEl("button", `wiki-cat-chip${state.activeCategory === "all" ? " is-active" : ""}`, `All (${state.data.articles.length})`);
    allBtn.type = "button";
    allBtn.addEventListener("click", () => {
      state.activeCategory = "all";
      renderCatChips();
      renderSidebarList();
    });
    wrap.appendChild(allBtn);

    state.data.categories.forEach((cat) => {
      const btn = makeEl(
        "button",
        `wiki-cat-chip${state.activeCategory === cat.id ? " is-active" : ""}`,
        `${cat.short} (${cat.count})`
      );
      btn.type = "button";
      btn.addEventListener("click", () => {
        state.activeCategory = cat.id;
        renderCatChips();
        renderSidebarList();
      });
      wrap.appendChild(btn);
    });
  };

  const renderSidebarList = () => {
    const nav = $("wikiNavList");
    clearEl(nav);
    const q = state.sidebarQuery.trim().toLowerCase();
    const groups = new Map();

    state.data.articles.forEach((art) => {
      if (state.activeCategory !== "all" && art.category !== state.activeCategory) return;
      if (q) {
        const hay = `${art.title} ${art.summary} ${(art.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return;
      }
      if (!groups.has(art.category)) groups.set(art.category, []);
      groups.get(art.category).push(art);
    });

    if (groups.size === 0) {
      nav.appendChild(makeEl("p", "wiki-empty-note", "No matching articles."));
      return;
    }

    state.data.categories.forEach((cat) => {
      const list = groups.get(cat.id);
      if (!list || !list.length) return;
      nav.appendChild(makeEl("div", "wiki-nav-group-hdr", `${cat.label} (${list.length})`));
      list.forEach((art) => {
        const btn = makeEl("button", `wiki-nav-item${art.id === state.activeArticleId ? " is-active" : ""}`);
        btn.type = "button";
        const deg = (art.outlinks ? art.outlinks.length : 0) + (art.backlinks ? art.backlinks.length : 0);
        btn.appendChild(makeEl("span", "", art.title));
        btn.appendChild(makeEl("span", "wiki-nav-deg", String(deg)));
        btn.addEventListener("click", () => {
          openArticle(art.id);
          $("wikiSidebar").classList.remove("is-open");
          $("wikiMobileNavBtn").setAttribute("aria-expanded", "false");
        });
        nav.appendChild(btn);
      });
    });
  };

  /* ── Article rendering ─────────────────────────────────────────────────── */
  const openArticle = (articleId, pushHash = true) => {
    const art = state.byId.get(articleId) || state.byId.get(state.data.default_article) || state.data.articles[0];
    if (!art) return;
    state.activeArticleId = art.id;
    setViewMode("article", false);
    if (pushHash) setCleanHash(`article=${encodeURIComponent(art.id)}`);

    const cat = state.catById.get(art.category) || { label: art.category, color: "#a855f7" };
    $("wikiArticleCrumb").textContent = `Wiki / ${cat.label} / ${art.id}`;

    const badges = $("wikiArticleBadges");
    clearEl(badges);
    badges.appendChild(makeEl("span", "wiki-tag wiki-tag-cat", cat.label));
    if (art.status) badges.appendChild(makeEl("span", "wiki-tag wiki-tag-status", art.status));
    (art.tags || []).slice(0, 6).forEach((t) => {
      badges.appendChild(makeEl("span", "wiki-tag", `#${t}`));
    });

    $("wikiArticleTitle").textContent = art.title;
    $("wikiArticleSummary").textContent = art.summary || "";

    const body = $("wikiArticleBody");
    clearEl(body);
    (art.sections || []).forEach((sec) => {
      const secEl = makeEl("section", "wiki-section");
      secEl.appendChild(makeEl("h2", "", sec.heading));
      renderMarkdownBlock(secEl, sec.body);
      body.appendChild(secEl);
    });

    // Outlinks & Backlinks
    const out = art.outlinks || [];
    const back = art.backlinks || [];
    $("wikiOutCount").textContent = String(out.length);
    $("wikiBackCount").textContent = String(back.length);

    const outWrap = $("wikiOutList");
    clearEl(outWrap);
    if (!out.length) {
      outWrap.appendChild(makeEl("span", "wiki-empty-note", "No outbound links."));
    } else {
      out.forEach((tid) => {
        const target = state.byId.get(tid);
        if (!target) return;
        const b = makeEl("button", "wiki-conn-pill", target.title);
        b.type = "button";
        b.addEventListener("click", () => openArticle(tid));
        outWrap.appendChild(b);
      });
    }

    const backWrap = $("wikiBackList");
    clearEl(backWrap);
    if (!back.length) {
      backWrap.appendChild(makeEl("span", "wiki-empty-note", "No articles link here yet."));
    } else {
      back.forEach((sid) => {
        const source = state.byId.get(sid);
        if (!source) return;
        const b = makeEl("button", "wiki-conn-pill", source.title);
        b.type = "button";
        b.addEventListener("click", () => openArticle(sid));
        backWrap.appendChild(b);
      });
    }

    // External deep links into portals
    const extWrap = $("wikiDocLinks");
    clearEl(extWrap);
    (art.doc_links || []).forEach((lnk) => {
      const a = makeEl("a", "wiki-btn wiki-btn-secondary wiki-btn-sm", `${lnk.label} ↗`);
      a.href = safeHref(lnk.href);
      extWrap.appendChild(a);
    });

    // Structured Infobox
    $("wikiInfoboxHead").textContent = art.title;
    const dl = $("wikiInfoboxList");
    clearEl(dl);
    (art.infobox || []).forEach(([k, v]) => {
      const row = makeEl("div", "wiki-infobox-row");
      row.appendChild(makeEl("dt", "wiki-infobox-dt", String(k)));
      row.appendChild(makeEl("dd", "wiki-infobox-dd", String(v)));
      dl.appendChild(row);
    });

    renderSidebarList();
    drawMiniGraph();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* ── Local 1-Hop Mini Graph Canvas ─────────────────────────────────────── */
  const drawMiniGraph = () => {
    const canvas = $("wikiMiniGraphCanvas");
    if (!canvas || !state.data || !state.activeArticleId) return;
    const art = state.byId.get(state.activeArticleId);
    if (!art) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(220, Math.round(rect.width || 260));
    const h = 220;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const bgCol = getComputedStyle(document.documentElement).getPropertyValue("--wk-bg").trim();
    ctx.fillStyle = bgCol || (isLight ? "#f7f5fb" : "#0b090e");
    ctx.fillRect(0, 0, w, h);

    const neighborIds = Array.from(new Set([...(art.outlinks || []), ...(art.backlinks || [])])).slice(0, 14);
    const cx = w / 2;
    const cy = h / 2;
    const rad = Math.min(w, h) * 0.36;
    const positioned = [{ id: art.id, x: cx, y: cy, r: 9, center: true, cat: art.category, title: art.title }];

    neighborIds.forEach((nid, i) => {
      const nArt = state.byId.get(nid);
      if (!nArt) return;
      const angle = (i / Math.max(1, neighborIds.length)) * Math.PI * 2 - Math.PI / 2;
      positioned.push({
        id: nid,
        x: cx + Math.cos(angle) * rad,
        y: cy + Math.sin(angle) * rad,
        r: 6,
        center: false,
        cat: nArt.category,
        title: nArt.title
      });
    });
    state.miniNodes = positioned;

    // Edges
    ctx.strokeStyle = isLight ? "rgba(124, 58, 237, 0.3)" : "rgba(168, 85, 247, 0.35)";
    ctx.lineWidth = 1.2;
    positioned.slice(1).forEach((n) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();
    });

    // Nodes + compact labels
    ctx.font = "10px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    positioned.forEach((n) => {
      const cat = state.catById.get(n.cat) || { color: "#a855f7" };
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = cat.color;
      ctx.fill();
      if (n.center) {
        ctx.strokeStyle = isLight ? "#161124" : "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      const shortLbl = n.title.length > 16 ? `${n.title.slice(0, 15)}…` : n.title;
      ctx.fillStyle = isLight ? "#161124" : "#e5def5";
      ctx.fillText(shortLbl, n.x, n.y + (n.center ? 19 : 14));
    });
  };

  /* ── Full Interactive Knowledge Graph Canvas ───────────────────────────── */
  const renderGraphLegend = () => {
    const wrap = $("wikiGraphLegend");
    clearEl(wrap);
    state.data.categories.forEach((cat, idx) => {
      const hidden = state.hiddenGraphCats.has(cat.id);
      const btn = makeEl("button", `wiki-legend-chip${hidden ? " is-dim" : ""}`);
      btn.type = "button";
      const dot = makeEl("span", `wiki-legend-dot wiki-dot-${idx % 7}`);
      btn.appendChild(dot);
      btn.appendChild(makeEl("span", "", `${cat.short} (${cat.count})`));
      btn.addEventListener("click", () => {
        if (state.hiddenGraphCats.has(cat.id)) state.hiddenGraphCats.delete(cat.id);
        else state.hiddenGraphCats.add(cat.id);
        renderGraphLegend();
        drawFullGraph();
      });
      wrap.appendChild(btn);
    });
  };

  const getVisibleGraphSet = () => {
    const nodes = state.data.graph.nodes;
    const activeArt = state.byId.get(state.activeArticleId);
    const egoSet = new Set();
    if (state.egoOnly && activeArt) {
      egoSet.add(activeArt.id);
      (activeArt.outlinks || []).forEach((id) => egoSet.add(id));
      (activeArt.backlinks || []).forEach((id) => egoSet.add(id));
    }
    const visNodes = nodes.filter((n) => {
      if (state.hiddenGraphCats.has(n.category)) return false;
      if (state.egoOnly && egoSet.size && !egoSet.has(n.id)) return false;
      return true;
    });
    const visIds = new Set(visNodes.map((n) => n.id));
    const visEdges = state.data.graph.edges.filter((e) => visIds.has(e.source) && visIds.has(e.target));
    return { visNodes, visEdges, visIds };
  };

  const nodeToScreen = (node, w, h) => {
    const wx = node.x * w;
    const wy = node.y * h;
    return {
      x: (wx - w / 2) * state.cam.scale + w / 2 + state.cam.x,
      y: (wy - h / 2) * state.cam.scale + h / 2 + state.cam.y
    };
  };

  /* ── Shortest-Path Concept Explorer (BFS on Knowledge Graph) ───────────── */
  const edgePairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const findShortestPath = (startId, endId) => {
    if (!state.data || !startId || !endId || !state.byId.has(startId) || !state.byId.has(endId)) return null;
    if (startId === endId) return [startId];
    const adj = new Map();
    state.data.graph.nodes.forEach((n) => adj.set(n.id, new Set()));
    state.data.graph.edges.forEach((e) => {
      if (adj.has(e.source) && adj.has(e.target)) {
        adj.get(e.source).add(e.target);
        adj.get(e.target).add(e.source);
      }
    });
    const queue = [startId];
    const parent = new Map([[startId, null]]);
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      if (cur === endId) break;
      const nbrs = adj.get(cur);
      if (!nbrs) continue;
      for (const nxt of nbrs) {
        if (!parent.has(nxt)) {
          parent.set(nxt, cur);
          queue.push(nxt);
        }
      }
    }
    if (!parent.has(endId)) return null;
    const path = [];
    let node = endId;
    while (node !== null) {
      path.push(node);
      node = parent.get(node);
    }
    path.reverse();
    return path;
  };

  const populatePathSelectors = () => {
    const selFrom = $("wikiPathFrom");
    const selTo = $("wikiPathTo");
    if (!selFrom || !selTo || !state.data) return;
    clearEl(selFrom);
    clearEl(selTo);
    const sorted = [...state.data.articles].sort((a, b) => a.title.localeCompare(b.title));
    sorted.forEach((art) => {
      const o1 = makeEl("option", "", art.title);
      o1.value = art.id;
      selFrom.appendChild(o1);
      const o2 = makeEl("option", "", art.title);
      o2.value = art.id;
      selTo.appendChild(o2);
    });
    const defFrom = state.byId.has("mouraud-2006-damned") ? "mouraud-2006-damned" : (state.activeArticleId || sorted[0].id);
    const defTo = state.byId.has("as-pat-033") ? "as-pat-033" : (sorted[sorted.length - 1].id);
    selFrom.value = defFrom;
    selTo.value = defTo;
  };

  const renderPathResult = (path) => {
    const wrap = $("wikiPathResult");
    if (!wrap) return;
    clearEl(wrap);
    if (!path) {
      wrap.appendChild(makeEl("span", "wiki-empty-note", "No undirected path connects those concepts."));
      return;
    }
    if (!path.length) return;
    const hops = Math.max(0, path.length - 1);
    wrap.appendChild(makeEl("span", "wiki-path-meta", `${hops} hop${hops === 1 ? "" : "s"}:`));
    path.forEach((id, idx) => {
      if (idx > 0) wrap.appendChild(makeEl("span", "wiki-path-sep", "→"));
      const art = state.byId.get(id);
      const btn = makeEl("button", "wiki-path-hop", art ? art.title : id);
      btn.type = "button";
      btn.addEventListener("click", () => openArticle(id));
      wrap.appendChild(btn);
    });
  };

  const runPathTrace = () => {
    const fromId = $("wikiPathFrom") ? $("wikiPathFrom").value : "";
    const toId = $("wikiPathTo") ? $("wikiPathTo").value : "";
    const path = findShortestPath(fromId, toId);
    state.traceEdgeKeys = new Set();
    if (!path) {
      state.tracePath = [];
      renderPathResult(null);
      drawFullGraph();
      return;
    }
    state.tracePath = path;
    for (let i = 0; i + 1 < path.length; i += 1) {
      state.traceEdgeKeys.add(edgePairKey(path[i], path[i + 1]));
    }
    // Ensure every traced node is visible in full-graph mode
    state.egoOnly = false;
    if ($("wikiGraphEgoOnly")) $("wikiGraphEgoOnly").checked = false;
    path.forEach((id) => {
      const a = state.byId.get(id);
      if (a) state.hiddenGraphCats.delete(a.category);
    });
    renderGraphLegend();
    renderPathResult(path);
    drawFullGraph();
  };

  const clearPathTrace = () => {
    state.tracePath = [];
    state.traceEdgeKeys = new Set();
    clearEl($("wikiPathResult"));
    drawFullGraph();
  };

  const drawFullGraph = () => {
    const canvas = $("wikiFullGraphCanvas");
    if (!canvas || !state.data) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(600, Math.round(rect.width || 1100));
    const h = Math.max(480, Math.round(rect.height || 620));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const bgCol = getComputedStyle(document.documentElement).getPropertyValue("--wk-bg").trim();
    ctx.fillStyle = bgCol || (isLight ? "#f7f5fb" : "#09070d");
    ctx.fillRect(0, 0, w, h);

    const { visNodes, visEdges } = getVisibleGraphSet();
    const posMap = new Map();
    visNodes.forEach((n) => posMap.set(n.id, nodeToScreen(n, w, h)));

    const hasTrace = state.tracePath.length >= 2;
    const traceIndex = new Map();
    state.tracePath.forEach((id, idx) => traceIndex.set(id, idx));

    const focusId = state.hoverNodeId || state.activeArticleId;
    const focusNeighbors = new Set();
    if (focusId) {
      focusNeighbors.add(focusId);
      visEdges.forEach((e) => {
        if (e.source === focusId) focusNeighbors.add(e.target);
        if (e.target === focusId) focusNeighbors.add(e.source);
      });
    }

    // Draw edges
    visEdges.forEach((e) => {
      const a = posMap.get(e.source);
      const b = posMap.get(e.target);
      if (!a || !b) return;
      const onPath = hasTrace && state.traceEdgeKeys.has(edgePairKey(e.source, e.target));
      const isHot = !hasTrace && focusId && (e.source === focusId || e.target === focusId);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      if (onPath) {
        ctx.save();
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3.2;
        ctx.shadowColor = "rgba(245, 158, 11, 0.65)";
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = isHot
          ? (isLight ? "rgba(124, 58, 237, 0.72)" : "rgba(34, 211, 238, 0.72)")
          : (isLight ? "rgba(88, 46, 168, 0.08)" : "rgba(168, 132, 255, 0.09)");
        ctx.lineWidth = isHot ? 1.7 : 0.85;
        ctx.stroke();
      }
    });

    // Draw nodes
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    visNodes.forEach((n) => {
      const p = posMap.get(n.id);
      const cat = state.catById.get(n.category) || { color: "#a855f7" };
      const onPath = hasTrace && traceIndex.has(n.id);
      const isFocus = n.id === focusId;
      const isNbr = focusNeighbors.has(n.id);
      const r = Math.max(4.5, Math.min(13, 4 + Math.sqrt(n.degree || 1) * 1.65)) * Math.min(1.4, Math.sqrt(state.cam.scale));

      ctx.globalAlpha = hasTrace ? (onPath ? 1.0 : 0.18) : ((!focusId || isNbr) ? 1.0 : 0.25);
      ctx.beginPath();
      ctx.arc(p.x, p.y, onPath ? r + 2.5 : r, 0, Math.PI * 2);
      ctx.fillStyle = onPath ? "#f59e0b" : cat.color;
      ctx.fill();

      if (onPath) {
        ctx.strokeStyle = isLight ? "#161124" : "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (isFocus || n.id === state.activeArticleId) {
        ctx.strokeStyle = isLight ? "#161124" : "#ffffff";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      if (onPath || (!hasTrace && (isFocus || n.degree >= 8 || state.cam.scale >= 1.35 || (state.hoverNodeId && isNbr)))) {
        const prefix = onPath ? `${traceIndex.get(n.id) + 1}. ` : "";
        const rawLbl = `${prefix}${n.title}`;
        const lbl = rawLbl.length > 28 ? `${rawLbl.slice(0, 27)}…` : rawLbl;
        ctx.fillStyle = onPath ? (isLight ? "#92400e" : "#fde68a") : (isLight ? "#161124" : "#f3effb");
        ctx.fillText(lbl, p.x, p.y + (onPath ? r + 15 : r + 12));
      }
    });
    ctx.globalAlpha = 1.0;

    // Update hover HUD
    const hoverBox = $("wikiGraphHover");
    if (state.hoverNodeId && state.byId.has(state.hoverNodeId)) {
      const ha = state.byId.get(state.hoverNodeId);
      const hc = state.catById.get(ha.category) || { label: ha.category };
      clearEl(hoverBox);
      hoverBox.appendChild(makeEl("strong", "", ha.title));
      hoverBox.appendChild(makeEl("div", "", `${hc.label} · ${(ha.outlinks || []).length} out · ${(ha.backlinks || []).length} backlinks`));
      hoverBox.hidden = false;
    } else {
      hoverBox.hidden = true;
    }
  };

  /* ── A-Z Index View ────────────────────────────────────────────────────── */
  const renderAlphaIndex = () => {
    const bar = $("wikiAlphaBar");
    const groupsWrap = $("wikiIndexGroups");
    clearEl(bar);
    clearEl(groupsWrap);

    const sorted = [...state.data.articles].sort((a, b) => a.title.localeCompare(b.title));
    const buckets = new Map();
    sorted.forEach((art) => {
      const ch = (art.title[0] || "#").toUpperCase();
      const key = /[A-Z]/.test(ch) ? ch : "0–9";
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(art);
    });

    const letters = Array.from(buckets.keys()).sort((a, b) => (a === "0–9" ? -1 : b === "0–9" ? 1 : a.localeCompare(b)));
    letters.forEach((ltr) => {
      const a = makeEl("a", "wiki-alpha-btn", ltr);
      a.href = `#alpha-${ltr}`;
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        const tgt = document.getElementById(`alpha-${ltr}`);
        if (tgt) tgt.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      bar.appendChild(a);

      const box = makeEl("div", "wiki-index-group");
      box.id = `alpha-${ltr}`;
      box.appendChild(makeEl("h3", "wiki-index-letter", ltr));
      const grid = makeEl("div", "wiki-index-grid");
      buckets.get(ltr).forEach((art) => {
        const cat = state.catById.get(art.category) || { short: art.category };
        const card = makeEl("button", "wiki-index-card");
        card.type = "button";
        card.appendChild(makeEl("span", "wiki-index-card-title", art.title));
        card.appendChild(makeEl("span", "wiki-index-card-meta", `${cat.short} · ${(art.backlinks || []).length} backlinks`));
        card.addEventListener("click", () => openArticle(art.id));
        grid.appendChild(card);
      });
      box.appendChild(grid);
      groupsWrap.appendChild(box);
    });
  };

  /* ── Command Palette Search ────────────────────────────────────────────── */
  const openSearch = () => {
    if (!state.data) return;
    $("wikiSearchModal").hidden = false;
    const inp = $("wikiSearchInput");
    inp.value = "";
    inp.focus();
    runSearch("");
  };

  const closeSearch = () => {
    $("wikiSearchModal").hidden = true;
  };

  const runSearch = (query) => {
    const q = query.trim().toLowerCase();
    const scored = [];
    state.data.articles.forEach((art) => {
      let score = 0;
      const t = art.title.toLowerCase();
      const s = (art.summary || "").toLowerCase();
      const tags = (art.tags || []).join(" ").toLowerCase();
      const body = (art.sections || []).map((x) => `${x.heading} ${x.body}`).join(" ").toLowerCase();
      if (!q) {
        score = (art.backlinks ? art.backlinks.length : 0) + (art.outlinks ? art.outlinks.length : 0);
      } else {
        if (t.includes(q)) score += 10;
        if (tags.includes(q)) score += 6;
        if (s.includes(q)) score += 4;
        if (body.includes(q)) score += 2;
      }
      if (score > 0 || !q) scored.push({ art, score });
    });
    scored.sort((a, b) => b.score - a.score || a.art.title.localeCompare(b.art.title));
    state.searchMatches = scored.slice(0, 18).map((x) => x.art);
    state.searchIdx = 0;
    renderSearchResults();
  };

  const renderSearchResults = () => {
    const wrap = $("wikiSearchResults");
    clearEl(wrap);
    if (!state.searchMatches.length) {
      wrap.appendChild(makeEl("p", "wiki-empty-note", "No matching wiki articles."));
      return;
    }
    state.searchMatches.forEach((art, idx) => {
      const cat = state.catById.get(art.category) || { short: art.category };
      const btn = makeEl("button", `wiki-search-hit${idx === state.searchIdx ? " is-sel" : ""}`);
      btn.type = "button";
      const top = makeEl("div", "wiki-search-hit-title");
      top.appendChild(makeEl("span", "", art.title));
      top.appendChild(makeEl("span", "wiki-tag", cat.short));
      btn.appendChild(top);
      btn.appendChild(makeEl("div", "wiki-search-hit-sub", (art.summary || "").slice(0, 130)));
      btn.addEventListener("click", () => {
        closeSearch();
        openArticle(art.id);
      });
      wrap.appendChild(btn);
    });
  };

  /* ── Export Article as Markdown ────────────────────────────────────────── */
  const exportCurrentMarkdown = () => {
    const art = state.byId.get(state.activeArticleId);
    if (!art) return;
    const lines = [
      `# ${art.title}`,
      "",
      `> ${state.meta ? state.meta.watermark : "CONFIDENTIAL NDA"}`,
      "",
      art.summary || "",
      "",
      "## Summary Card",
      ...(art.infobox || []).map(([k, v]) => `- **${k}:** ${v}`),
      ""
    ];
    (art.sections || []).forEach((sec) => {
      lines.push(`## ${sec.heading}`, "", String(sec.body || "").replace(WIKILINK_RE, (_m, id, lbl) => lbl || id), "");
    });
    const safeMd = lines.join("\n").replace(TOKEN_REDACT_RE, "[redacted]");
    const blob = new Blob([safeMd], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alphasort-wiki-${art.id}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ── Copy clean article permalink (never includes NDA token) ───────────── */
  const copyArticlePermalink = () => {
    if (!state.activeArticleId) return;
    const btn = $("wikiCopyLinkBtn");
    const cleanUrl = `${window.location.origin}${window.location.pathname}#article=${encodeURIComponent(state.activeArticleId)}`;
    const flash = (lbl) => {
      if (!btn) return;
      btn.textContent = lbl;
      window.setTimeout(() => { btn.textContent = "Copy Link"; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cleanUrl).then(() => flash("Copied!"), () => flash("Copy Failed"));
    } else {
      flash("Copied!");
    }
  };

  const applyHashRoute = () => {
    if (!state.data) return;
    const h = (window.location.hash || "").replace(/^#/, "");
    if (h === "graph") {
      setViewMode("graph", false);
    } else if (h === "index") {
      setViewMode("index", false);
    } else if (h.startsWith("article=")) {
      let decoded = state.data.default_article;
      try {
        decoded = decodeURIComponent(h.slice(8)) || state.data.default_article;
      } catch (_e) {
        decoded = state.data.default_article;
      }
      if (decoded !== state.activeArticleId || state.viewMode !== "article") {
        openArticle(decoded, false);
      }
    }
  };

  /* ── Ask Live NDA Advisor about current article ────────────────────────── */
  const askAdvisorAboutArticle = () => {
    const art = state.byId.get(state.activeArticleId);
    if (!art) return;
    const prompt = `Explain "${art.title}" from the alphasort Knowledge Wiki, how it connects to the rest of the architecture, and what verified numbers back it.`;
    const drawer = document.querySelector(".la-drawer");
    const fab = document.querySelector(".la-fab");
    if (fab && (!drawer || drawer.hidden)) fab.click();
    window.setTimeout(() => {
      const inp = document.querySelector(".la-input");
      if (inp) {
        inp.value = prompt;
        inp.focus();
      }
    }, 120);
  };

  /* ── Mount unlocked wiki payload ───────────────────────────────────────── */
  const mountWiki = (bundle, meta) => {
    state.data = bundle;
    state.meta = meta;
    state.byId = new Map();
    state.catById = new Map();
    bundle.articles.forEach((a) => state.byId.set(a.id, a));
    bundle.categories.forEach((c) => state.catById.set(c.id, c));

    $("wikiBrandProduct").textContent = bundle.brand.product;
    $("wikiVersionPill").textContent = bundle.brand.version;
    $("ndaStatusPill").textContent = `${meta.nda_id} · Unlocked`;
    $("ndaStatusPill").className = "wiki-pill wiki-pill-ok";
    $("wikiWatermark").textContent = meta.watermark;
    $("wikiStatsBar").textContent = `${bundle.stats.articles} articles · ${bundle.stats.links} links · ${bundle.stats.categories} domains`;
    $("wikiLegalFooter").textContent = bundle.legal_note;

    const sessWrap = $("wikiSessionInline");
    clearEl(sessWrap);
    sessWrap.appendChild(makeEl("span", "", `${meta.licensee} (${meta.role})`));
    const lockBtn = makeEl("button", "wiki-btn wiki-btn-secondary wiki-btn-sm", "Lock Vault");
    lockBtn.type = "button";
    lockBtn.addEventListener("click", lockWiki);
    sessWrap.appendChild(lockBtn);

    const pLinks = $("wikiPortalLinks");
    clearEl(pLinks);
    (bundle.nav_links || []).forEach((lnk) => {
      const a = makeEl("a", "wiki-portal-link", `→ ${lnk.label}`);
      a.href = safeHref(lnk.href);
      pLinks.appendChild(a);
    });
    if (meta && Array.isArray(meta.scopes) && meta.scopes.includes("field-ops")) {
      const fo = makeEl("a", "wiki-portal-link", "→ Field Ops GIS & Deal Simulator");
      fo.href = "../field-ops/";
      pLinks.appendChild(fo);
    }

    $("ndaGateSection").hidden = true;
    $("wikiWorkspace").hidden = false;
    $("wikiSubbar").hidden = false;
    $("wikiSearchTrigger").hidden = false;

    renderCatChips();
    renderGraphLegend();
    populatePathSelectors();

    // Respect URL hash deep link
    const h = (window.location.hash || "").replace(/^#/, "");
    if (h === "graph") {
      state.activeArticleId = bundle.default_article;
      setViewMode("graph", false);
    } else if (h === "index") {
      state.activeArticleId = bundle.default_article;
      setViewMode("index", false);
    } else if (h.startsWith("article=")) {
      let decoded = bundle.default_article;
      try {
        decoded = decodeURIComponent(h.slice(8)) || bundle.default_article;
      } catch (_e) {
        decoded = bundle.default_article;
      }
      openArticle(decoded, false);
    } else {
      openArticle(bundle.default_article, false);
    }
  };

  const lockWiki = () => {
    if (window.ALPHASORT_VAULT) window.ALPHASORT_VAULT.clearSessionToken();
    state.data = null;
    state.meta = null;
    state.byId = new Map();
    state.catById = new Map();
    state.activeArticleId = "";
    state.searchMatches = [];
    state.miniNodes = [];
    state.tracePath = [];
    state.traceEdgeKeys = new Set();
    // Purge all decrypted article, index, sidebar, search, and canvas DOM contents
    [
      "wikiArticleCrumb", "wikiArticleBadges", "wikiArticleTitle", "wikiArticleSummary",
      "wikiArticleBody", "wikiOutList", "wikiBackList", "wikiDocLinks", "wikiInfoboxHead",
      "wikiInfoboxList", "wikiNavList", "wikiCatChips", "wikiGraphLegend", "wikiAlphaBar",
      "wikiIndexGroups", "wikiSearchResults", "wikiPortalLinks", "wikiSessionInline",
      "wikiWatermark", "wikiStatsBar", "wikiLegalFooter",
      "wikiPathFrom", "wikiPathTo", "wikiPathResult"
    ].forEach((id) => {
      const node = $(id);
      if (node) clearEl(node);
    });
    ["wikiMiniGraphCanvas", "wikiFullGraphCanvas"].forEach((cid) => {
      const c = $(cid);
      if (c && c.getContext) {
        const ctx = c.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, c.width, c.height);
      }
    });
    closeSearch();
    $("wikiWorkspace").hidden = true;
    $("wikiSubbar").hidden = true;
    $("wikiSearchTrigger").hidden = true;
    $("ndaGateSection").hidden = false;
    $("ndaStatusPill").textContent = "NDA Token Required";
    $("ndaStatusPill").className = "wiki-pill wiki-pill-lock";
    $("ndaTokenInput").value = "";
    try {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    } catch (_e) { /* ignore */ }
  };

  /* ── Unlock flow ───────────────────────────────────────────────────────── */
  const showGateStatus = (msg, isOk = false) => {
    const el = $("ndaGateStatus");
    el.textContent = msg;
    el.className = `wiki-gate-status${isOk ? " is-ok" : ""}`;
    el.hidden = false;
  };

  const attemptUnlock = async (rawToken, isAuto = false) => {
    const btn = $("ndaUnlockBtn");
    if (btn) btn.disabled = true;
    try {
      const cfg = window.ALPHASORT_CONFIG || {};
      const res = await window.ALPHASORT_VAULT.unlockVertical({
        token: rawToken,
        slug: SLUG,
        basePath: "../",
        authEndpoint: cfg.ndaAuthEndpoint || "",
        onProgress: (msg) => {
          if (!isAuto) showGateStatus(msg, true);
        }
      });
      $("ndaGateStatus").hidden = true;
      mountWiki(res.briefing, res.meta);
    } catch (err) {
      if (!isAuto) {
        showGateStatus(err && err.message ? err.message : "Failed to decrypt Knowledge Wiki vault.");
        const scopeWrap = $("ndaScopeLinks");
        clearEl(scopeWrap);
        if (err && Array.isArray(err.authorizedScopes)) {
          err.authorizedScopes.filter((s) => s !== SLUG).forEach((s) => {
            const isPort = s === "portfolio";
            const isSc = s === "protocol" || s === "gateway" || s === "harness" || s === "mcp-docs" || s === "wiki";
            const a = makeEl("a", "wiki-btn wiki-btn-secondary wiki-btn-sm", isPort ? "Open Data Room →" : `Open ${s} →`);
            a.href = isPort ? "../verticals/" : isSc ? `../${s}/` : `../verticals/${s}/`;
            scopeWrap.appendChild(a);
          });
        }
        try {
          window.dispatchEvent(new CustomEvent("alphasort:nda-auth-failed", { detail: { slug: SLUG } }));
        } catch (_e) { /* ignore */ }
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  /* ── Wire UI listeners ─────────────────────────────────────────────────── */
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

  $("wikiMobileNavBtn").addEventListener("click", () => {
    const sb = $("wikiSidebar");
    const open = sb.classList.toggle("is-open");
    $("wikiMobileNavBtn").setAttribute("aria-expanded", String(open));
  });

  $("wikiSidebarInput").addEventListener("input", (ev) => {
    state.sidebarQuery = ev.target.value || "";
    renderSidebarList();
  });

  $("modeArticleBtn").addEventListener("click", () => setViewMode("article"));
  $("modeGraphBtn").addEventListener("click", () => setViewMode("graph"));
  $("modeIndexBtn").addEventListener("click", () => setViewMode("index"));
  $("wikiFocusGraphBtn").addEventListener("click", () => {
    state.egoOnly = true;
    $("wikiGraphEgoOnly").checked = true;
    setViewMode("graph");
  });
  $("wikiExpandGraphBtn").addEventListener("click", () => setViewMode("graph"));
  $("wikiCopyLinkBtn").addEventListener("click", copyArticlePermalink);
  $("wikiPrintBtn").addEventListener("click", () => window.print());
  $("wikiExportMdBtn").addEventListener("click", exportCurrentMarkdown);
  $("wikiAskAdvisorBtn").addEventListener("click", askAdvisorAboutArticle);
  $("wikiPathTraceBtn").addEventListener("click", runPathTrace);
  $("wikiPathClearBtn").addEventListener("click", clearPathTrace);

  $("wikiGraphEgoOnly").addEventListener("change", (ev) => {
    state.egoOnly = Boolean(ev.target.checked);
    drawFullGraph();
  });
  $("wikiGraphResetBtn").addEventListener("click", () => {
    state.cam = { x: 0, y: 0, scale: 1 };
    state.hiddenGraphCats.clear();
    state.egoOnly = false;
    state.tracePath = [];
    state.traceEdgeKeys = new Set();
    clearEl($("wikiPathResult"));
    $("wikiGraphEgoOnly").checked = false;
    renderGraphLegend();
    drawFullGraph();
  });

  window.addEventListener("hashchange", applyHashRoute);
  window.addEventListener("popstate", applyHashRoute);

  // Mini graph click navigation
  $("wikiMiniGraphCanvas").addEventListener("click", (ev) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const mx = ev.clientX - rect.left;
    const my = ev.clientY - rect.top;
    for (const n of state.miniNodes) {
      if (Math.hypot(mx - n.x, my - n.y) <= n.r + 7) {
        if (n.id !== state.activeArticleId) openArticle(n.id);
        return;
      }
    }
  });

  // Full graph pan, zoom, hover, click
  const fullCanvas = $("wikiFullGraphCanvas");
  const hitTestFullGraph = (clientX, clientY) => {
    if (!state.data) return "";
    const rect = fullCanvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const w = Math.max(600, Math.round(rect.width || 1100));
    const h = Math.max(480, Math.round(rect.height || 620));
    const { visNodes } = getVisibleGraphSet();
    let best = "";
    let bestD = 18;
    for (const n of visNodes) {
      const p = nodeToScreen(n, w, h);
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d < bestD) { bestD = d; best = n.id; }
    }
    return best;
  };

  fullCanvas.addEventListener("mousedown", (ev) => {
    state.dragging = true;
    state.dragStart = { x: ev.clientX, y: ev.clientY, cx: state.cam.x, cy: state.cam.y };
  });
  window.addEventListener("mousemove", (ev) => {
    if (state.viewMode !== "graph" || !state.data) return;
    if (state.dragging) {
      state.cam.x = state.dragStart.cx + (ev.clientX - state.dragStart.x);
      state.cam.y = state.dragStart.cy + (ev.clientY - state.dragStart.y);
      drawFullGraph();
      return;
    }
    const hid = hitTestFullGraph(ev.clientX, ev.clientY);
    if (hid !== state.hoverNodeId) {
      state.hoverNodeId = hid;
      drawFullGraph();
    }
  });
  window.addEventListener("mouseup", (ev) => {
    if (!state.dragging) return;
    const moved = Math.hypot(ev.clientX - state.dragStart.x, ev.clientY - state.dragStart.y);
    state.dragging = false;
    if (moved < 5) {
      const clicked = hitTestFullGraph(ev.clientX, ev.clientY);
      if (clicked) openArticle(clicked);
    }
  });
  fullCanvas.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.12 : 0.89;
    state.cam.scale = Math.max(0.55, Math.min(3.5, state.cam.scale * factor));
    drawFullGraph();
  }, { passive: false });

  // Search modal controls
  $("wikiSearchTrigger").addEventListener("click", openSearch);
  $("wikiSearchCloseBtn").addEventListener("click", closeSearch);
  $("wikiSearchModal").addEventListener("click", (ev) => {
    if (ev.target === $("wikiSearchModal")) closeSearch();
  });
  $("wikiSearchInput").addEventListener("input", (ev) => runSearch(ev.target.value || ""));
  $("wikiSearchInput").addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      state.searchIdx = Math.min(state.searchMatches.length - 1, state.searchIdx + 1);
      renderSearchResults();
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      state.searchIdx = Math.max(0, state.searchIdx - 1);
      renderSearchResults();
    } else if (ev.key === "Enter" && state.searchMatches[state.searchIdx]) {
      ev.preventDefault();
      const target = state.searchMatches[state.searchIdx];
      closeSearch();
      openArticle(target.id);
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (!state.data) return;
    if ((ev.key === "k" && (ev.metaKey || ev.ctrlKey)) || (ev.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA")) {
      ev.preventDefault();
      openSearch();
    } else if (ev.key === "Escape" && !$("wikiSearchModal").hidden) {
      closeSearch();
    }
  });

  window.addEventListener("resize", () => {
    if (!state.data) return;
    drawMiniGraph();
    if (state.viewMode === "graph") drawFullGraph();
  });

  window.addEventListener("alphasort:scheme-changed", () => {
    if (!state.data) return;
    drawMiniGraph();
    if (state.viewMode === "graph") drawFullGraph();
  });

  /* ── Auto-unlock from URL #token=... or sessionStorage ─────────────────── */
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
