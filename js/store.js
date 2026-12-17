/**
 * ZEMIZDAT Storefront — Interactive Configurator, Hardware Inspector,
 * Hardened Reservation Bag (R-09: pure DOM/textContent rendering, integer qty 1..10,
 * null-prototype catalog re-hydration, accessible focus management)
 * & Stripe-Staged Checkout Modal.
 */
(function () {
  const SITE_VERSION = "0.9.3";
  const MAX_QTY = 10;
  const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const VALID_FINISHES = new Set([
    "Obsidian Matte PA12",
    "Signal Graphite",
    "Translucent Smoke (Lab)",
    "Standard",
  ]);

  const CATALOG = Object.assign(Object.create(null), {
    "zb2-node": {
      id: "zb2-node",
      name: "ZB-2 Pocket Node",
      price: 79,
      img: `assets/img/hero-zb2.jpg?v=${SITE_VERSION}`,
      meta: "1× ZB-2 unit · 1200 mAh NTC cell · USB-C cable",
    },
    "zb2-duo": {
      id: "zb2-duo",
      name: "ZB-2 Courier Duo",
      price: 149,
      img: `assets/img/lifestyle-zb2.jpg?v=${SITE_VERSION}`,
      meta: "2× ZB-2 units · 2× USB-C cables · Dual kraft tray",
    },
    "zb2-field-kit": {
      id: "zb2-field-kit",
      name: "ZB-2 Field & Lab Kit",
      price: 219,
      img: `assets/img/kit-zb2.jpg?v=${SITE_VERSION}`,
      meta: "2× ZB-2 + 1× MHF4 Lab PCB (453-00044) + headers",
    },
    "zbes4-unit": {
      id: "zbes4-unit",
      name: "ZB-ES-4 Enhanced Security Node",
      price: 139,
      img: `assets/img/hero-zbes4.jpg?v=${SITE_VERSION}`,
      meta: "Full ZB-2 (BL54L15 · LiPo · microSD · IMU) + Isolated Dual-TRNG · Solid PA12 Shell",
    },
    "zbes4-auditor": {
      id: "zbes4-auditor",
      name: "ZB-ES-4 Auditor Bench Kit",
      price: 189,
      img: `assets/img/zbes4-pcb-3d.png?v=${SITE_VERSION}`,
      meta: "1× Assembled ZB-ES-4 Rev 0.2 + 1× Bare ENIG audit PCB + SWD/SPI ribbons + probe clips",
    },
    "addon-microsd": {
      id: "addon-microsd",
      name: "32 GB Industrial microSD Card",
      price: 14,
      img: `assets/img/hero-zb2.jpg?v=${SITE_VERSION}`,
      meta: "SLC/pSLC archive card · FAT32 pre-formatted",
    },
    "addon-blocker": {
      id: "addon-blocker",
      name: "USB-C Hardware Data-Blocker",
      price: 12,
      img: `assets/img/lifestyle-zb2.jpg?v=${SITE_VERSION}`,
      meta: "Hardware D+/D− disconnect for untrusted chargers",
    },
  });

  const HW_VIEWS = Object.assign(Object.create(null), {
    exploded: {
      src: `assets/img/zb2-exploded.jpg?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-2 Rev 0.3 exploded hardware parts diagram (pre-EVT render) with U6 LSM6DSV16X 6-axis IMU",
      left: "REV 0.3 ARCHITECTURE (PRE-EVT RENDER): 4-layer ENIG PCB + BL54L15 + nPM1300 + U6 LSM6DSV16X IMU + 8 MB NOR",
      right: `CERN-OHL-P-2.0 · Pre-EVT v${SITE_VERSION}`,
    },
    pcb: {
      src: `assets/img/zb2-pcb-3d.png?v=${SITE_VERSION}`,
      alt: "ZB-2 Rev 0.3 KiCad 7 3D PCB top render",
      left: "KICAD 7 PCB TOP (REV 0.3): 50.8 × 22.86 mm Feather · 71 parts · 146 vias · 0 clearance errors (2 waived J2 edge tabs)",
      right: "Gerber X2 + STEP in repo",
    },
    pcb_bottom: {
      src: `assets/img/zb2-pcb-3d-bottom.png?v=${SITE_VERSION}`,
      alt: "ZB-2 Rev 0.3 KiCad 7 3D PCB bottom render showing U6 ST LSM6DSV16X 6-axis IMU in SE bay",
      left: "KICAD 7 PCB BOTTOM (REV 0.3): Native U6 ST LSM6DSV16X IMU (0x6A, INT1 P2.07) + C19/C20 · 0 clearance errors",
      right: "3.12 mm clear of antenna",
    },
    shell_iso: {
      src: `assets/img/zb2-cad-iso.png?v=${SITE_VERSION}`,
      alt: "ZB-2 Rev 0.4 OpenSCAD assembled pocket enclosure showing 60.0 x 67.5 x 20.4 mm profile and deeply recessed 3-sided guarded buttons",
      left: "REV 0.4 GUARDED SHELL (CAD): 60.0 × 67.5 × 20.4 mm · Recessed −1.20/−1.35 mm keys inside smooth 3-sided guards",
      right: "Support-free 3D printable",
    },
    enclosure: {
      src: `assets/img/zb2-cad-exploded.png?v=${SITE_VERSION}`,
      alt: "ZB-2 Rev 0.4 OpenSCAD parametric pocket enclosure exploded CAD stack with optional TPU seals",
      left: "REV 0.4 OPENSCAD SHELL: 60.0 × 67.5 × 20.4 mm · Smooth 3-sided button guards · Optional TPU seals",
      right: "9 manifold STLs verified",
    },
    internal: {
      src: `assets/img/zb2-cad-internal.png?v=${SITE_VERSION}`,
      alt: "ZB-2 Rev 0.4 internal assembly showing 103040 LiPo, S-bend battery strain relief, and RF-clear NE PCB bay",
      left: "INTERNAL ARCHITECTURE: PCB-North / Battery-South · R1.8 S-bend wire strain relief · 11.28 mm batt→RF",
      right: "10.6 mm clear under J3",
    },
    ports: {
      src: `assets/img/zb2-cad-ports.png?v=${SITE_VERSION}`,
      alt: "ZB-2 Rev 0.4 recessed guarded buttons and optional captive 95A TPU USB-C/microSD dust cover",
      left: "PORT COVER & GUARDS: Optional captive 95A TPU USB-C/microSD plug · Recessed −1.20/−1.35 mm keys",
      right: "Zero overhangs / supports",
    },
    drawing: {
      src: `assets/img/zb2-enclosure-drawing.png?v=${SITE_VERSION}`,
      alt: "ZB-2 Rev 0.4 dimensioned 2D engineering drawing Sheet 2 showing RF map, S-bend strain relief, and Z-axis stack-up",
      left: "2D ENGINEERING DRAWING (REV 0.4): Internal RF keep-out map, S-bend strain relief & full 20.4 mm Z stack-up",
      right: "SVG + PNG + PDF in repo",
    },
  });

  const ES4_VIEWS = Object.assign(Object.create(null), {
    hero: {
      src: `assets/img/hero-zbes4.jpg?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 matte obsidian enhanced security pocket node concept render with solid deck and smooth 3-sided guarded controls",
      left: "ZB-ES-4 REV 0.3 CONCEPT RENDER (PRE-EVT): 82 × 88 × 21 mm solid PA12 shell · 1:1 aligned guarded USER/WAKE · Captive TPU Cover",
      right: `CERN-OHL-P-2.0 · Pre-EVT v${SITE_VERSION}`,
    },
    shell_iso: {
      src: `assets/img/zbes4-cad-iso.png?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 OpenSCAD assembled solid-deck pocket enclosure showing non-overlapping 3-sided guarded buttons and 4 LED pipes",
      left: "REV 0.3 SOLID SHELL (CAD): 82 × 88 × 21 mm continuous top deck (no acrylic window) · 1:1 aligned SW1–SW5 & LED1–LED4",
      right: "Support-free 3D printable",
    },
    pcb: {
      src: `assets/img/zbes4-pcb-3d.png?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.2 KiCad 7 3D matte-black ENIG PCB top isometric render",
      left: "KICAD 7 PCB TOP (REV 0.2): 72 × 44 mm 4-layer · 115 parts · NW Avalanche Core + U7 STM32U5 + NE BL54L15 · 0 DRC errors",
      right: "Gerbers + 11.6 MB STEP in repo",
    },
    pcb_bottom: {
      src: `assets/img/zbes4-pcb-bottom.png?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.2 KiCad 7 3D PCB bottom render showing microSD, nPM1300 PMIC, 8 MB NOR, U6 IMU, and J5 SPI tap",
      left: "KICAD 7 PCB BOTTOM (REV 0.2): Push-push microSD (J2) + nPM1300 (U2) + 8 MB NOR (U3) + U6 LSM6DSV16X IMU + J5 ES_SPI tap",
      right: "0 unconnected · 0 missing STEP",
    },
    internal: {
      src: `assets/img/zbes4-cad-internal.png?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 internal layout showing PCB-North and 103040 LiPo-South RF isolation",
      left: "INTERNAL LAYOUT: PCB-North / 103040 LiPo-South · 5.0/4.8 mm RF air gaps · ≥ 31 mm LiPo→BL54L15 · S-bend wire relief",
      right: "OpenSCAD + 8 STLs in repo",
    },
    enclosure: {
      src: `assets/img/zbes4-cad-exploded.png?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 OpenSCAD parametric 3D-printable solid-deck pocket enclosure exploded view",
      left: "OPENSCAD EXPLODED (REV 0.3): 82 × 88 × 21 mm support-free solid shell (no window) · Zero-rattle plungers · 95A TPU seals",
      right: "8 manifold STLs verified",
    },
    cutaway: {
      src: `assets/img/zbes4-cad-cutaway.png?v=${SITE_VERSION}`,
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 OpenSCAD switch centerline cutaway proving 1:1 plunger-to-KMR2 alignment",
      left: "BUTTON ALIGNMENT CUTAWAY: Exact 1:1 KMR2 alignment · Stepped 45° zero-rattle plungers · Non-overlapping 3-sided guards",
      right: "Pocket-safe + eyes-free wipe",
    },
  });

  const STORAGE_KEY = "zemizdat_cart_v1";
  let selectedFinish = "Obsidian Matte PA12";
  let cart = loadCart();
  // Immediately persist sanitized cart back to localStorage so any tampered entries are scrubbed
  try {
    if (localStorage.getItem(STORAGE_KEY) !== null) saveCart();
  } catch {
    // Ignore storage access errors in strict privacy browsers
  }

  function clampQty(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return 0;
    const i = Math.floor(n);
    if (i < 1) return 0;
    return Math.min(MAX_QTY, i);
  }

  /**
   * Re-hydrate persisted cart strictly from authoritative CATALOG definitions:
   * ignores any tampered price/name/img/HTML or prototype keys in localStorage
   * and clamps qty to integer 1..10.
   */
  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      const merged = new Map();
      for (const entry of parsed) {
        if (!entry || typeof entry !== "object") continue;
        const id = typeof entry.id === "string" ? entry.id : "";
        if (!hasOwn(CATALOG, id)) continue;
        const item = CATALOG[id];
        const qty = clampQty(entry.qty);
        if (qty < 1) continue;
        const isAccessory = id.startsWith("addon-");
        const finish = isAccessory
          ? "Standard"
          : VALID_FINISHES.has(entry.finish) && entry.finish !== "Standard"
            ? entry.finish
            : "Obsidian Matte PA12";
        const key = `${id}::${finish}`;
        const prev = merged.get(key);
        if (prev) {
          prev.qty = Math.min(MAX_QTY, prev.qty + qty);
        } else {
          merged.set(key, {
            key,
            id: item.id,
            name: item.name,
            price: item.price,
            finish,
            img: item.img,
            qty,
          });
        }
      }
      return Array.from(merged.values());
    } catch {
      return [];
    }
  }

  function saveCart() {
    try {
      // Persist only minimal sanitized keys (id, finish, integer qty)
      const minimal = cart.map(({ id, finish, qty }) => ({ id, finish, qty }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(minimal));
    } catch {
      // Ignore private-browsing storage restrictions
    }
  }

  // Toast helper
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  // Mobile nav toggle
  const mobileBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  function closeMobileNav(restoreFocus = false) {
    if (!navLinks || !mobileBtn) return;
    const wasOpen = navLinks.classList.contains("open");
    navLinks.classList.remove("open");
    mobileBtn.setAttribute("aria-expanded", "false");
    if (restoreFocus && wasOpen) mobileBtn.focus();
  }
  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      mobileBtn.setAttribute("aria-expanded", String(open));
    });
    navLinks.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => closeMobileNav(false));
    });
  }

  // Reusable accessible tablist helper (ARIA selected, aria-labelledby sync, Left/Right/Home/End keyboard navigation)
  function wireTabList(selector, onSelect) {
    const tabs = Array.from(document.querySelectorAll(selector));
    if (tabs.length === 0) return null;

    function syncPanelLabel(btn) {
      const panelId = btn.getAttribute("aria-controls");
      if (panelId && btn.id) {
        const panel = document.getElementById(panelId);
        if (panel) panel.setAttribute("aria-labelledby", btn.id);
      }
    }

    function activate(btn, focusBtn) {
      tabs.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
        b.setAttribute("tabindex", active ? "0" : "-1");
      });
      syncPanelLabel(btn);
      if (focusBtn) btn.focus();
      onSelect(btn);
    }

    tabs.forEach((btn, idx) => {
      const isInitial = btn.classList.contains("active");
      btn.setAttribute("aria-selected", String(isInitial));
      btn.setAttribute("tabindex", isInitial ? "0" : "-1");
      if (isInitial) syncPanelLabel(btn);

      btn.addEventListener("click", () => activate(btn, false));
      btn.addEventListener("keydown", (e) => {
        let next = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        if (next >= 0) {
          e.preventDefault();
          activate(tabs[next], true);
        }
      });
    });

    return { tabs, activate };
  }

  // Hardware Inspector tabs (ZB-2)
  const hwImg = document.getElementById("hwViewportImg");
  const hwCapLeft = document.getElementById("hwCapLeft");
  const hwCapRight = document.getElementById("hwCapRight");
  wireTabList("[data-hw-view]", (btn) => {
    const key = btn.dataset.hwView || "";
    if (!hasOwn(HW_VIEWS, key) || !hwImg) return;
    const view = HW_VIEWS[key];
    hwImg.src = view.src;
    hwImg.alt = view.alt;
    if (hwCapLeft) hwCapLeft.textContent = view.left;
    if (hwCapRight) hwCapRight.textContent = view.right;
  });

  // ZB-ES-4 Hardware Inspector tabs
  const es4Img = document.getElementById("es4ViewportImg");
  const es4CapLeft = document.getElementById("es4CapLeft");
  const es4CapRight = document.getElementById("es4CapRight");
  wireTabList("[data-es4-view]", (btn) => {
    const key = btn.dataset.es4View || "";
    if (!hasOwn(ES4_VIEWS, key) || !es4Img) return;
    const view = ES4_VIEWS[key];
    es4Img.src = view.src;
    es4Img.alt = view.alt;
    if (es4CapLeft) es4CapLeft.textContent = view.left;
    if (es4CapRight) es4CapRight.textContent = view.right;
  });

  // Shop Category Filter Tabs
  const shopTabApi = wireTabList("[data-shop-cat]", (btn) => {
    const cat = btn.dataset.shopCat || "all";
    document.querySelectorAll(".sku-card[data-cat]").forEach((card) => {
      const show = cat === "all" || card.dataset.cat === cat;
      card.classList.toggle("is-hidden", !show);
    });
    document.querySelectorAll(".sku-grid, .sku-grid-2").forEach((grid) => {
      const hasVisible = grid.querySelector(".sku-card:not(.is-hidden)") !== null;
      grid.classList.toggle("is-hidden", !hasVisible);
    });
  });

  // Reset shop category filter when footer product links jump to #shop
  document.querySelectorAll("[data-reset-shop]").forEach((link) => {
    link.addEventListener("click", () => {
      if (!shopTabApi) return;
      const allBtn = shopTabApi.tabs.find((b) => b.dataset.shopCat === "all");
      if (allBtn) shopTabApi.activate(allBtn, false);
    });
  });

  // Finish selector
  const swatchBtns = Array.from(document.querySelectorAll(".swatch-btn"));
  swatchBtns.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.classList.contains("active")));
    btn.addEventListener("click", () => {
      swatchBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      const cand = btn.dataset.finish || "Obsidian Matte PA12";
      selectedFinish = VALID_FINISHES.has(cand) ? cand : "Obsidian Matte PA12";
      showToast(`Finish selected: ${selectedFinish}`);
    });
  });

  // Cart Drawer & Modal elements
  const backdrop = document.getElementById("drawerBackdrop");
  const drawer = document.getElementById("cartDrawer");
  const openCartBtn = document.getElementById("openCartBtn");
  const closeCartBtn = document.getElementById("closeCartBtn");
  const cartItemsEl = document.getElementById("cartItems");
  const cartBadge = document.getElementById("cartBadge");
  const cartSubtotalEl = document.getElementById("cartSubtotal");
  const cartShippingLabelEl = document.getElementById("cartShippingLabel");
  const cartShippingEl = document.getElementById("cartShipping");
  const cartTotalEl = document.getElementById("cartTotal");
  const checkoutBtn = document.getElementById("openCheckoutBtn");
  const bgLandmarks = Array.from(document.querySelectorAll(".skip-link, .top-banner, header, main, footer"));

  const modalWrap = document.getElementById("checkoutModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const modalSummary = document.getElementById("modalOrderSummary");
  const manifestPre = document.getElementById("reservationManifest");
  const checkoutForm = document.getElementById("checkoutForm");
  const checkoutSubmitBtn = checkoutForm?.querySelector('button[type="submit"]') || null;
  const copyManifestBtn = document.getElementById("copyManifestBtn");
  const downloadManifestBtn = document.getElementById("downloadManifestBtn");

  let activeDialog = null;
  let lastFocusedBeforeDialog = null;

  function setDialogVisibility(el, open) {
    if (!el) return;
    el.classList.toggle("open", open);
    el.setAttribute("aria-hidden", String(!open));
    el.inert = !open;
  }

  function getFocusable(container) {
    if (!container) return [];
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
  }

  function setBackgroundInert(isInert) {
    bgLandmarks.forEach((el) => {
      el.inert = isInert;
    });
  }

  function openDrawer() {
    if (!activeDialog && document.activeElement instanceof HTMLElement) {
      lastFocusedBeforeDialog = document.activeElement;
    }
    setDialogVisibility(modalWrap, false);
    backdrop?.classList.add("open");
    setDialogVisibility(drawer, true);
    setBackgroundInert(true);
    document.body.classList.add("dialog-open");
    activeDialog = drawer;
    closeCartBtn?.focus();
  }

  function closeAll() {
    const hadDialog = activeDialog !== null;
    backdrop?.classList.remove("open");
    setDialogVisibility(drawer, false);
    setDialogVisibility(modalWrap, false);
    setBackgroundInert(false);
    document.body.classList.remove("dialog-open");
    activeDialog = null;
    if (hadDialog && lastFocusedBeforeDialog && typeof lastFocusedBeforeDialog.focus === "function") {
      lastFocusedBeforeDialog.focus();
      lastFocusedBeforeDialog = null;
    }
  }

  // Ensure initial inert state matches aria-hidden="true"
  setDialogVisibility(drawer, false);
  setDialogVisibility(modalWrap, false);

  openCartBtn?.addEventListener("click", openDrawer);
  closeCartBtn?.addEventListener("click", closeAll);
  closeModalBtn?.addEventListener("click", closeAll);
  backdrop?.addEventListener("click", closeAll);
  modalWrap?.addEventListener("click", (e) => {
    if (e.target === modalWrap) closeAll();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAll();
      closeMobileNav(true);
      return;
    }
    if (e.key === "Tab" && activeDialog) {
      const focusables = getFocusable(activeDialog);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!activeDialog.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  function addToCart(skuId) {
    if (!skuId || !hasOwn(CATALOG, skuId)) return;
    const item = CATALOG[skuId];
    const isAccessory = skuId.startsWith("addon-");
    const finish = isAccessory ? "Standard" : selectedFinish;
    const key = `${skuId}::${finish}`;
    const existing = cart.find((c) => c.key === key);
    if (existing) {
      if (existing.qty >= MAX_QTY) {
        showToast(`Maximum ${MAX_QTY} per SKU in Batch 0 reservations`);
        openDrawer();
        return;
      }
      existing.qty += 1;
    } else {
      cart.push({
        key,
        id: item.id,
        name: item.name,
        price: item.price,
        finish,
        img: item.img,
        qty: 1,
      });
    }
    saveCart();
    renderCart();
    showToast(`Added ${item.name} to reservation bag`);
    openDrawer();
  }

  document.querySelectorAll("[data-add-sku]").forEach((btn) => {
    btn.addEventListener("click", () => addToCart(btn.dataset.addSku));
  });

  function computeTotals() {
    let subtotal = 0;
    let count = 0;
    let hasBattery = false;
    for (const c of cart) {
      if (!hasOwn(CATALOG, c.id)) continue;
      const cat = CATALOG[c.id];
      const qty = clampQty(c.qty);
      subtotal += cat.price * qty;
      count += qty;
      if (!c.id.startsWith("addon-")) hasBattery = true;
    }
    const shipping = count === 0 ? 0 : subtotal >= 149 ? 0 : 12;
    return { subtotal, count, shipping, total: subtotal + shipping, hasBattery };
  }

  function updateQty(idx, delta) {
    if (!cart[idx]) return;
    const key = cart[idx].key;
    const action = delta < 0 ? "dec" : "inc";
    const next = cart[idx].qty + delta;
    let removed = false;
    if (next <= 0) {
      cart.splice(idx, 1);
      removed = true;
    } else if (next > MAX_QTY) {
      cart[idx].qty = MAX_QTY;
      showToast(`Maximum ${MAX_QTY} per SKU in Batch 0 reservations`);
    } else {
      cart[idx].qty = next;
    }
    saveCart();
    renderCart();
    if (activeDialog === drawer) {
      if (!removed) {
        const target = Array.from(cartItemsEl?.querySelectorAll(".qty-btn") || []).find(
          (b) => b.dataset.cartKey === key && b.dataset.qtyAction === action
        );
        if (target) {
          target.focus();
          return;
        }
      }
      closeCartBtn?.focus();
    }
  }

  function renderCart() {
    const { subtotal, count, shipping, total, hasBattery } = computeTotals();
    if (cartBadge) cartBadge.textContent = String(count);
    if (openCartBtn) {
      openCartBtn.setAttribute(
        "aria-label",
        `Open reservation bag (${count} ${count === 1 ? "item" : "items"})`
      );
    }
    if (cartSubtotalEl) cartSubtotalEl.textContent = `$${subtotal}`;
    if (cartShippingLabelEl) {
      cartShippingLabelEl.textContent =
        count > 0 && !hasBattery ? "Est. Shipping (Standard)" : "Est. Shipping (UN 3481)";
    }
    if (cartShippingEl) cartShippingEl.textContent = count === 0 ? "$0" : shipping === 0 ? "FREE" : `$${shipping}`;
    if (cartTotalEl) cartTotalEl.textContent = `$${total} USD`;
    if (checkoutBtn) checkoutBtn.disabled = count === 0;

    if (!cartItemsEl) return;
    cartItemsEl.replaceChildren();

    if (cart.length === 0) {
      const empty = document.createElement("div");
      empty.className = "cart-empty";
      const p1 = document.createElement("p");
      p1.textContent = "Your Batch 0 reservation bag is empty.";
      const p2 = document.createElement("p");
      p2.textContent = "Select a ZB-2 or ZB-ES-4 kit to configure your hardware order.";
      empty.append(p1, p2);
      cartItemsEl.appendChild(empty);
      return;
    }

    cart.forEach((c, idx) => {
      if (!hasOwn(CATALOG, c.id)) return;
      const cat = CATALOG[c.id];

      const row = document.createElement("div");
      row.className = "cart-item";

      const img = document.createElement("img");
      img.src = cat.img;
      img.alt = cat.name;
      img.width = 64;
      img.height = 48;
      img.decoding = "async";

      const info = document.createElement("div");

      const title = document.createElement("div");
      title.className = "cart-item-title";
      title.textContent = cat.name;

      const meta = document.createElement("div");
      meta.className = "cart-item-meta";
      meta.textContent = `${c.finish} · $${cat.price} ea (est.)`;

      const qtyRow = document.createElement("div");
      qtyRow.className = "qty-row";

      const decBtn = document.createElement("button");
      decBtn.className = "qty-btn";
      decBtn.type = "button";
      decBtn.dataset.cartKey = c.key;
      decBtn.dataset.qtyAction = "dec";
      decBtn.setAttribute("aria-label", `Decrease quantity of ${cat.name}`);
      decBtn.textContent = "−";
      decBtn.addEventListener("click", () => updateQty(idx, -1));

      const qtyVal = document.createElement("span");
      qtyVal.className = "mono cart-qty-val";
      qtyVal.textContent = String(c.qty);

      const incBtn = document.createElement("button");
      incBtn.className = "qty-btn";
      incBtn.type = "button";
      incBtn.dataset.cartKey = c.key;
      incBtn.dataset.qtyAction = "inc";
      incBtn.setAttribute("aria-label", `Increase quantity of ${cat.name}`);
      incBtn.textContent = "+";
      incBtn.addEventListener("click", () => updateQty(idx, 1));

      qtyRow.append(decBtn, qtyVal, incBtn);
      info.append(title, meta, qtyRow);

      const lineTotal = document.createElement("div");
      lineTotal.className = "mono cart-line-total";
      lineTotal.textContent = `$${cat.price * c.qty}`;

      row.append(img, info, lineTotal);
      cartItemsEl.appendChild(row);
    });
  }

  function buildOrderPayload() {
    const email = document.getElementById("checkoutEmail")?.value?.trim() || "";
    const region = document.getElementById("checkoutRegion")?.value || "US";
    const totals = computeTotals();
    return {
      product: "ZEMIZDAT Hardware",
      batch: "Batch-0-PreEVT",
      release_spec: `v${SITE_VERSION}`,
      currency: "USD",
      region,
      email: email || "(not provided)",
      items: cart
        .filter((c) => hasOwn(CATALOG, c.id))
        .map(({ id, finish, qty }) => ({
          sku: id,
          name: CATALOG[id].name,
          finish,
          qty: clampQty(qty),
        })),
      client_est_subtotal_usd: totals.subtotal,
      client_est_shipping_usd: totals.shipping,
      client_est_total_usd: totals.total,
      pricing_authority: "Display estimate only — live Stripe Checkout re-prices strictly server-side from SKU ids and integer qty (1..10).",
      stripe_mode: window.ZEMIZDAT_STRIPE?.mode || "staged",
      generated_at: new Date().toISOString(),
    };
  }

  function openCheckoutModal() {
    if (cart.length === 0) return;
    if (!activeDialog && document.activeElement instanceof HTMLElement) {
      lastFocusedBeforeDialog = document.activeElement;
    }
    setDialogVisibility(drawer, false);
    backdrop?.classList.add("open");
    setDialogVisibility(modalWrap, true);
    setBackgroundInert(true);
    document.body.classList.add("dialog-open");
    activeDialog = modalWrap;
    const totals = computeTotals();
    if (modalSummary) {
      modalSummary.textContent = `${totals.count} item(s) · Est. total $${totals.total} USD (No payment charged in staged Pre-EVT mode)`;
    }
    if (manifestPre) {
      manifestPre.textContent = JSON.stringify(buildOrderPayload(), null, 2);
    }
    closeModalBtn?.focus();
  }

  checkoutBtn?.addEventListener("click", openCheckoutModal);

  const refreshManifest = () => {
    if (manifestPre) manifestPre.textContent = JSON.stringify(buildOrderPayload(), null, 2);
  };
  checkoutForm?.addEventListener("input", refreshManifest);
  checkoutForm?.addEventListener("change", refreshManifest);

  let checkoutInFlight = false;
  checkoutForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (checkoutInFlight) return;
    const payload = buildOrderPayload();
    if (manifestPre) manifestPre.textContent = JSON.stringify(payload, null, 2);
    if (!window.ZEMIZDAT_STRIPE || typeof window.ZEMIZDAT_STRIPE.startCheckout !== "function") {
      showToast("Batch 0 reservation manifest ready — Stripe adapter unavailable");
      return;
    }
    checkoutInFlight = true;
    if (checkoutSubmitBtn) checkoutSubmitBtn.disabled = true;
    try {
      const result = await window.ZEMIZDAT_STRIPE.startCheckout(payload);
      if (!result.handled) {
        showToast("Batch 0 reservation manifest ready — Stripe checkout staged");
      }
    } catch (err) {
      showToast(`Checkout error: ${err?.message || "Unknown error"}`);
    } finally {
      checkoutInFlight = false;
      if (checkoutSubmitBtn) checkoutSubmitBtn.disabled = false;
    }
  });

  copyManifestBtn?.addEventListener("click", async () => {
    const text = JSON.stringify(buildOrderPayload(), null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Reservation JSON copied to clipboard");
    } catch {
      showToast("Select and copy the manifest text above");
    }
  });

  downloadManifestBtn?.addEventListener("click", () => {
    const text = JSON.stringify(buildOrderPayload(), null, 2);
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zemizdat-batch0-reservation-v${SITE_VERSION}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Downloaded reservation JSON");
  });

  renderCart();
})();
