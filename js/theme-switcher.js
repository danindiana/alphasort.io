/* alphasort — Universal Color Scheme Switcher Widget
 * Works across Landing, Verification, all 14 Verticals & Product Stacks,
 * Data Room, Protocol/Gateway/Harness, MCP Docs, and Encrypted Knowledge Wiki.
 * Strict CSP compliant: zero innerHTML, zero inline styles, zero third-party URLs.
 */
(() => {
  "use strict";

  const SCHEME_KEY = "alphasort_scheme_v1";
  const PREFS_KEY = "alphasort_field_prefs_v1";
  const WIKI_THEME_KEY = "alphasort_theme_v1";

  const SCHEMES = [
    { id: "obsidian", label: "Obsidian Cyan", short: "Obsidian", mode: "dark", meta: "#05070b" },
    { id: "ultraviolet", label: "Ultraviolet", short: "Violet", mode: "dark", meta: "#0b090e" },
    { id: "emerald", label: "Matrix Emerald", short: "Emerald", mode: "dark", meta: "#040b08" },
    { id: "amber", label: "Silicon Foundry", short: "Foundry", mode: "dark", meta: "#0d0906" },
    { id: "arctic", label: "Arctic Daylight", short: "Arctic", mode: "light", meta: "#f4f7fb" },
    { id: "parchment", label: "Warm Parchment", short: "Paper", mode: "light", meta: "#f8f4ec" },
  ];

  const byId = new Map(SCHEMES.map((s) => [s.id, s]));
  const root = document.documentElement;
  let lastDark = "obsidian";
  let lastLight = "arctic";
  let activeScheme = "obsidian";

  const defaultSchemeForPage = () => {
    const p = window.location.pathname || "";
    if (p.includes("/wiki") || p.includes("/mcp-docs")) return "ultraviolet";
    return "obsidian";
  };

  const readSavedScheme = () => {
    try {
      const saved = window.localStorage.getItem(SCHEME_KEY);
      if (saved && byId.has(saved)) return saved;
      // Respect legacy dark/light preference if visitor already toggled before
      const wikiT = window.localStorage.getItem(WIKI_THEME_KEY);
      if (wikiT === "light") return "arctic";
      const rawPrefs = window.localStorage.getItem(PREFS_KEY);
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs);
        if (parsed && parsed.theme === "light") return "arctic";
      }
    } catch (_err) {
      /* ignore storage errors */
    }
    return defaultSchemeForPage();
  };

  const persistScheme = (schemeObj) => {
    try {
      window.localStorage.setItem(SCHEME_KEY, schemeObj.id);
      window.localStorage.setItem(WIKI_THEME_KEY, schemeObj.mode);
      let prefs = {};
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) prefs = JSON.parse(raw) || {};
      prefs.theme = schemeObj.mode;
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (_err) {
      /* ignore storage errors */
    }
  };

  let triggerDot = null;
  let triggerLbl = null;
  let optionButtons = new Map();

  const syncUi = (schemeObj) => {
    if (triggerDot) triggerDot.className = `as-scheme-dot as-swatch-${schemeObj.id}`;
    if (triggerLbl) triggerLbl.textContent = schemeObj.short;
    optionButtons.forEach((btn, id) => {
      const active = id === schemeObj.id;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });
    const toggleBtn = document.getElementById("themeToggleBtn");
    if (toggleBtn) {
      const isLight = schemeObj.mode === "light";
      toggleBtn.setAttribute("aria-pressed", String(isLight));
      toggleBtn.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
    }
  };

  const applyScheme = (schemeId, persist = true) => {
    const schemeObj = byId.get(schemeId) || byId.get("obsidian");
    activeScheme = schemeObj.id;
    if (schemeObj.mode === "light") lastLight = schemeObj.id;
    else lastDark = schemeObj.id;

    root.setAttribute("data-scheme", schemeObj.id);
    root.setAttribute("data-theme", schemeObj.mode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", schemeObj.meta);

    if (persist) persistScheme(schemeObj);
    syncUi(schemeObj);

    try {
      window.dispatchEvent(new CustomEvent("alphasort:scheme-changed", {
        detail: { scheme: schemeObj.id, mode: schemeObj.mode }
      }));
    } catch (_err) {
      /* ignore */
    }
  };

  const makeEl = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const mountWidget = () => {
    const toggleBtn = document.getElementById("themeToggleBtn");
    if (!toggleBtn || !toggleBtn.parentNode || document.getElementById("schemeSwitcherBtn")) return;

    const wrap = makeEl("div", "as-scheme-wrap");
    const btn = makeEl("button", "as-scheme-btn");
    btn.id = "schemeSwitcherBtn";
    btn.type = "button";
    btn.setAttribute("aria-haspopup", "menu");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "Choose color scheme");
    btn.title = "Switch Color Scheme";

    triggerDot = makeEl("span", `as-scheme-dot as-swatch-${activeScheme}`);
    triggerDot.setAttribute("aria-hidden", "true");
    const curObj = byId.get(activeScheme) || SCHEMES[0];
    triggerLbl = makeEl("span", "as-scheme-label", curObj.short);
    btn.appendChild(triggerDot);
    btn.appendChild(triggerLbl);

    const popover = makeEl("div", "as-scheme-popover");
    popover.id = "schemePopover";
    popover.setAttribute("role", "menu");
    popover.setAttribute("aria-label", "Color scheme selector");
    popover.hidden = true;

    popover.appendChild(makeEl("div", "as-scheme-head", "Color Scheme"));
    const list = makeEl("div", "as-scheme-list");

    optionButtons = new Map();
    SCHEMES.forEach((s) => {
      const opt = makeEl("button", "as-scheme-opt");
      opt.type = "button";
      opt.setAttribute("role", "menuitemradio");
      opt.setAttribute("data-scheme-pick", s.id);
      const left = makeEl("span", "as-scheme-opt-left");
      const sw = makeEl("span", `as-scheme-dot as-swatch-${s.id}`);
      sw.setAttribute("aria-hidden", "true");
      left.appendChild(sw);
      left.appendChild(makeEl("span", "", s.label));
      opt.appendChild(left);
      opt.appendChild(makeEl("span", "as-scheme-mode", s.mode));
      opt.addEventListener("click", () => {
        applyScheme(s.id, true);
        popover.hidden = true;
        btn.setAttribute("aria-expanded", "false");
      });
      optionButtons.set(s.id, opt);
      list.appendChild(opt);
    });
    popover.appendChild(list);
    wrap.appendChild(btn);
    wrap.appendChild(popover);

    toggleBtn.parentNode.insertBefore(wrap, toggleBtn);
    syncUi(byId.get(activeScheme) || SCHEMES[0]);

    const closePopover = () => {
      if (!popover.hidden) {
        popover.hidden = true;
        btn.setAttribute("aria-expanded", "false");
      }
    };

    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const willOpen = popover.hidden;
      popover.hidden = !willOpen;
      btn.setAttribute("aria-expanded", String(willOpen));
    });

    document.addEventListener("click", (ev) => {
      if (!wrap.contains(ev.target)) closePopover();
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") closePopover();
    });

    // Keep palette synchronized when user clicks the existing Dark/Light toggle button
    toggleBtn.addEventListener("click", () => {
      window.setTimeout(() => {
        const mode = root.getAttribute("data-theme") === "light" ? "light" : "dark";
        const target = mode === "light" ? lastLight : lastDark;
        applyScheme(target, true);
      }, 0);
    });
  };

  // Apply immediately so zero flash-of-wrong-scheme
  applyScheme(readSavedScheme(), false);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountWidget);
  } else {
    mountWidget();
  }

  window.ALPHASORT_SCHEME = Object.freeze({
    schemes: SCHEMES,
    apply: (id) => applyScheme(id, true),
    current: () => activeScheme,
  });
})();
