(() => {
  "use strict";

  const STORAGE_KEY = "alphasort_field_prefs_v1";

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const clear = (node) => {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  };

  const readStoredTheme = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.theme === "light" || parsed.theme === "dark")) {
          return parsed.theme;
        }
      }
    } catch (_err) {
      /* ignore private mode storage */
    }
    return "dark";
  };

  const writeStoredTheme = (theme) => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      parsed.theme = theme;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    } catch (_err) {
      /* ignore */
    }
  };

  const initTheme = (onChange) => {
    const rootEl = document.documentElement;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const toggleBtn = document.getElementById("themeToggleBtn");
    const darkBtn = document.getElementById("themeDarkBtn");
    const lightBtn = document.getElementById("themeLightBtn");

    let current = readStoredTheme();

    const apply = (next) => {
      current = next === "light" ? "light" : "dark";
      const isLight = current === "light";
      rootEl.setAttribute("data-theme", current);
      if (themeMeta) {
        themeMeta.setAttribute("content", isLight ? "#f4f7fb" : "#05070b");
      }
      if (toggleBtn) {
        toggleBtn.setAttribute("aria-pressed", String(isLight));
        toggleBtn.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
      }
      if (darkBtn && lightBtn) {
        darkBtn.classList.toggle("is-active", !isLight);
        darkBtn.setAttribute("aria-pressed", String(!isLight));
        lightBtn.classList.toggle("is-active", isLight);
        lightBtn.setAttribute("aria-pressed", String(isLight));
      }
      writeStoredTheme(current);
      if (typeof onChange === "function") onChange(current);
    };

    apply(current);

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => apply(current === "light" ? "dark" : "light"));
    }
    [darkBtn, lightBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener("click", () => apply(btn.getAttribute("data-set-theme") || "dark"));
    });

    return {
      get: () => current,
      set: apply
    };
  };

  const initMobileNav = () => {
    const menuBtn = document.getElementById("mobileMenuBtn");
    const navLinks = document.getElementById("navLinks");
    if (!menuBtn || !navLinks) return;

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
  };

  const downloadText = (filename, content, mime) => {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const copyText = async (text) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_err) {
      /* fallback below */
    }
    return false;
  };

  window.ALPHASORT_UI = Object.freeze({
    el,
    clear,
    initTheme,
    initMobileNav,
    downloadText,
    copyText
  });
})();
