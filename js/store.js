/**
 * ZEMIZDAT ZB-2 Storefront — Interactive Configurator, Hardware Inspector,
 * Persistent Cart Drawer & Stripe-Staged Checkout Modal.
 */
(function () {
  const CATALOG = {
    "zb2-node": {
      id: "zb2-node",
      name: "ZB-2 Pocket Node",
      price: 79,
      img: "assets/img/hero-zb2.jpg",
      meta: "1× ZB-2 unit · 1200 mAh NTC cell · USB-C cable",
    },
    "zb2-duo": {
      id: "zb2-duo",
      name: "ZB-2 Courier Duo",
      price: 149,
      img: "assets/img/lifestyle-zb2.jpg",
      meta: "2× ZB-2 units · 2× USB-C cables · Dual kraft tray",
    },
    "zb2-field-kit": {
      id: "zb2-field-kit",
      name: "ZB-2 Field & Lab Kit",
      price: 219,
      img: "assets/img/kit-zb2.jpg",
      meta: "2× ZB-2 + 1× MHF4 Lab PCB (453-00044) + headers",
    },
    "zbes4-unit": {
      id: "zbes4-unit",
      name: "ZB-ES-4 Enhanced Security Node",
      price: 139,
      img: "assets/img/hero-zbes4.jpg?v=rev03",
      meta: "Full ZB-2 (BL54L15 · LiPo · microSD · IMU) + Isolated Dual-TRNG · Solid PA12 Shell",
    },
    "zbes4-auditor": {
      id: "zbes4-auditor",
      name: "ZB-ES-4 Auditor Bench Kit",
      price: 189,
      img: "assets/img/zbes4-pcb-3d.png?v=rev03",
      meta: "1× Assembled ZB-ES-4 Rev 0.2 + 1× Bare ENIG audit PCB + SWD/SPI ribbons + probe clips",
    },
    "addon-microsd": {
      id: "addon-microsd",
      name: "32 GB Industrial microSD",
      price: 14,
      img: "assets/img/zb2-pcb-3d.png",
      meta: "SLC/pSLC archive card · FAT32 pre-formatted",
    },
    "addon-blocker": {
      id: "addon-blocker",
      name: "USB-C Charge-Only Adapter",
      price: 12,
      img: "assets/img/lifestyle-zb2.jpg",
      meta: "Hardware D+/D− disconnect for untrusted chargers",
    },
  };

  const HW_VIEWS = {
    exploded: {
      src: "assets/img/zb2-exploded.jpg",
      alt: "ZEMIZDAT ZB-2 Rev 0.3 exploded hardware parts diagram with U6 LSM6DSV16X 6-axis IMU",
      left: "REV 0.3 ARCHITECTURE: 4-layer ENIG PCB + BL54L15 + nPM1300 + U6 LSM6DSV16X IMU + 8 MB NOR",
      right: "CERN-OHL-P-2.0 · Pre-EVT v0.6.0",
    },
    pcb: {
      src: "assets/img/zb2-pcb-3d.png",
      alt: "ZB-2 Rev 0.3 KiCad 7 3D PCB top render",
      left: "KICAD 7 PCB TOP (REV 0.3): 50.8 × 22.86 mm Feather · 71 parts · 146 vias · 0 DRC errors",
      right: "Gerber X2 + STEP in repo",
    },
    pcb_bottom: {
      src: "assets/img/zb2-pcb-3d-bottom.png",
      alt: "ZB-2 Rev 0.3 KiCad 7 3D PCB bottom render showing U6 ST LSM6DSV16X 6-axis IMU in SE bay",
      left: "KICAD 7 PCB BOTTOM (REV 0.3): Native U6 ST LSM6DSV16X IMU (0x6A, INT1 P2.07) + C19/C20 · 0 DRC errors",
      right: "3.12 mm clear of antenna",
    },
    shell_iso: {
      src: "assets/img/zb2-cad-iso.png",
      alt: "ZB-2 Rev 0.4 OpenSCAD assembled pocket enclosure showing 60.0 x 67.5 x 20.4 mm profile and deeply recessed 3-sided guarded buttons",
      left: "REV 0.4 GUARDED SHELL (CAD): 60.0 × 67.5 × 20.4 mm · Recessed −1.20/−1.35 mm keys inside smooth 3-sided guards",
      right: "Support-free 3D printable",
    },
    enclosure: {
      src: "assets/img/zb2-cad-exploded.png",
      alt: "ZB-2 Rev 0.4 OpenSCAD parametric pocket enclosure exploded CAD stack with optional TPU seals",
      left: "REV 0.4 OPENSCAD SHELL: 60.0 × 67.5 × 20.4 mm · Smooth 3-sided button guards · Optional TPU seals",
      right: "9 manifold STLs verified",
    },
    internal: {
      src: "assets/img/zb2-cad-internal.png",
      alt: "ZB-2 Rev 0.4 internal assembly showing 103040 LiPo, S-bend battery strain relief, and RF-clear NE PCB bay",
      left: "INTERNAL ARCHITECTURE: PCB-North / Battery-South · R1.8 S-bend wire strain relief · 11.28 mm batt→RF",
      right: "10.6 mm clear under J3",
    },
    ports: {
      src: "assets/img/zb2-cad-ports.png",
      alt: "ZB-2 Rev 0.4 recessed guarded buttons and optional captive 95A TPU USB-C/microSD dust cover",
      left: "PORT COVER & GUARDS: Optional captive 95A TPU USB-C/microSD plug · Recessed −1.20/−1.35 mm keys",
      right: "Zero overhangs / supports",
    },
    drawing: {
      src: "assets/img/zb2-enclosure-drawing.png",
      alt: "ZB-2 Rev 0.4 dimensioned 2D engineering drawing Sheet 2 showing RF map, S-bend strain relief, and Z-axis stack-up",
      left: "2D ENGINEERING DRAWING (REV 0.4): Internal RF keep-out map, S-bend strain relief & full 20.4 mm Z stack-up",
      right: "SVG + PNG + PDF in repo",
    },
  };

  const ES4_VIEWS = {
    hero: {
      src: "assets/img/hero-zbes4.jpg?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 matte obsidian enhanced security pocket node with solid deck and smooth 3-sided guarded controls",
      left: "ZB-ES-4 REV 0.3 STUDIO RENDER: 82 × 88 × 21 mm solid PA12 shell · 1:1 aligned guarded USER/WAKE · Captive TPU Cover",
      right: "CERN-OHL-P-2.0 · Pre-EVT v0.8.0",
    },
    shell_iso: {
      src: "assets/img/zbes4-cad-iso.png?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 OpenSCAD assembled solid-deck pocket enclosure showing non-overlapping 3-sided guarded buttons and 4 LED pipes",
      left: "REV 0.3 SOLID SHELL (CAD): 82 × 88 × 21 mm continuous top deck (no acrylic window) · 1:1 aligned SW1–SW5 & LED1–LED4",
      right: "Support-free 3D printable",
    },
    pcb: {
      src: "assets/img/zbes4-pcb-3d.png?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.2 KiCad 7 3D matte-black ENIG PCB top isometric render",
      left: "KICAD 7 PCB TOP (REV 0.2): 72 × 44 mm 4-layer · 115 parts · NW Avalanche Core + U7 STM32U5 + NE BL54L15 · 0 DRC errors",
      right: "Gerbers + 11.3 MB STEP in repo",
    },
    pcb_bottom: {
      src: "assets/img/zbes4-pcb-bottom.png?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.2 KiCad 7 3D PCB bottom render showing microSD, nPM1300 PMIC, 8 MB NOR, U6 IMU, and J5 SPI tap",
      left: "KICAD 7 PCB BOTTOM (REV 0.2): Push-push microSD (J2) + nPM1300 (U2) + 8 MB NOR (U3) + U6 LSM6DSV16X IMU + J5 ES_SPI tap",
      right: "0 unconnected · 0 missing STEP",
    },
    internal: {
      src: "assets/img/zbes4-cad-internal.png?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 internal layout showing PCB-North and 103040 LiPo-South RF isolation",
      left: "INTERNAL LAYOUT: PCB-North / 103040 LiPo-South · 5.0/4.8 mm RF air gaps · ≥ 31 mm LiPo→BL54L15 · S-bend wire relief",
      right: "OpenSCAD + 8 STLs in repo",
    },
    enclosure: {
      src: "assets/img/zbes4-cad-exploded.png?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 OpenSCAD parametric 3D-printable solid-deck pocket enclosure exploded view",
      left: "OPENSCAD EXPLODED (REV 0.3): 82 × 88 × 21 mm support-free solid shell (no window) · Zero-rattle plungers · 95A TPU seals",
      right: "8 manifold STLs verified",
    },
    cutaway: {
      src: "assets/img/zbes4-cad-cutaway.png?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 OpenSCAD switch centerline cutaway proving 1:1 plunger-to-KMR2 alignment",
      left: "BUTTON ALIGNMENT CUTAWAY: Exact 1:1 KMR2 alignment · Stepped 45° zero-rattle plungers · Non-overlapping 3-sided guards",
      right: "Pocket-safe + eyes-free wipe",
    },
    print_plate: {
      src: "assets/img/zbes4-cad-print-plate.png?v=rev03",
      alt: "ZEMIZDAT ZB-ES-4 Rev 0.3 OpenSCAD flat-bed support-free 3D print plate showing bottom shell, inverted solid top shell, and 4 stepped button caps",
      left: "SUPPORT-FREE PRINT PLATE: Flat-bed bottom shell + inverted solid top deck + 4× 45°-flared zero-rattle button plungers",
      right: "FDM / MJF PA12 / SLA ready",
    },
  };

  const STORAGE_KEY = "zemizdat_cart_v1";
  let selectedFinish = "Obsidian Matte PA12";
  let cart = loadCart();

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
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
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  // Mobile nav toggle
  const mobileBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      mobileBtn.setAttribute("aria-expanded", String(open));
    });
    navLinks.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => navLinks.classList.remove("open"));
    });
  }

  // Hardware Inspector tabs
  const hwImg = document.getElementById("hwViewportImg");
  const hwCapLeft = document.getElementById("hwCapLeft");
  const hwCapRight = document.getElementById("hwCapRight");
  document.querySelectorAll(".hw-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.hwView;
      const view = HW_VIEWS[key];
      if (!view || !hwImg) return;
      document.querySelectorAll(".hw-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      hwImg.src = view.src;
      hwImg.alt = view.alt;
      if (hwCapLeft) hwCapLeft.textContent = view.left;
      if (hwCapRight) hwCapRight.textContent = view.right;
    });
  });

  // ZB-ES-4 Hardware Inspector tabs
  const es4Img = document.getElementById("es4ViewportImg");
  const es4CapLeft = document.getElementById("es4CapLeft");
  const es4CapRight = document.getElementById("es4CapRight");
  document.querySelectorAll("[data-es4-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.es4View;
      const view = ES4_VIEWS[key];
      if (!view || !es4Img) return;
      document.querySelectorAll("[data-es4-view]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      es4Img.src = view.src;
      es4Img.alt = view.alt;
      if (es4CapLeft) es4CapLeft.textContent = view.left;
      if (es4CapRight) es4CapRight.textContent = view.right;
    });
  });

  // Shop Category Filter Tabs
  document.querySelectorAll("[data-shop-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.dataset.shopCat || "all";
      document.querySelectorAll("[data-shop-cat]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".sku-card[data-cat]").forEach((card) => {
        const show = cat === "all" || card.dataset.cat === cat;
        card.classList.toggle("is-hidden", !show);
      });
    });
  });

  // Finish selector
  document.querySelectorAll(".swatch-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".swatch-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedFinish = btn.dataset.finish || "Obsidian Matte PA12";
      showToast(`Finish selected: ${selectedFinish}`);
    });
  });

  // Cart Drawer elements
  const backdrop = document.getElementById("drawerBackdrop");
  const drawer = document.getElementById("cartDrawer");
  const cartItemsEl = document.getElementById("cartItems");
  const cartBadge = document.getElementById("cartBadge");
  const cartSubtotalEl = document.getElementById("cartSubtotal");
  const cartShippingEl = document.getElementById("cartShipping");
  const cartTotalEl = document.getElementById("cartTotal");
  const checkoutBtn = document.getElementById("openCheckoutBtn");

  // Modal elements
  const modalWrap = document.getElementById("checkoutModal");
  const modalSummary = document.getElementById("modalOrderSummary");
  const manifestPre = document.getElementById("reservationManifest");
  const checkoutForm = document.getElementById("checkoutForm");
  const copyManifestBtn = document.getElementById("copyManifestBtn");
  const downloadManifestBtn = document.getElementById("downloadManifestBtn");

  function openDrawer() {
    backdrop?.classList.add("open");
    drawer?.classList.add("open");
    drawer?.setAttribute("aria-hidden", "false");
  }

  function closeAll() {
    backdrop?.classList.remove("open");
    drawer?.classList.remove("open");
    drawer?.setAttribute("aria-hidden", "true");
    modalWrap?.classList.remove("open");
    modalWrap?.setAttribute("aria-hidden", "true");
  }

  document.getElementById("openCartBtn")?.addEventListener("click", openDrawer);
  document.getElementById("closeCartBtn")?.addEventListener("click", closeAll);
  document.getElementById("closeModalBtn")?.addEventListener("click", closeAll);
  backdrop?.addEventListener("click", closeAll);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAll();
  });

  function addToCart(skuId) {
    const item = CATALOG[skuId];
    if (!item) return;
    const isAccessory = skuId.startsWith("addon-");
    const finish = isAccessory ? "Standard" : selectedFinish;
    const key = `${skuId}::${finish}`;
    const existing = cart.find((c) => c.key === key);
    if (existing) {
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
    const subtotal = cart.reduce((sum, c) => sum + c.price * c.qty, 0);
    const count = cart.reduce((sum, c) => sum + c.qty, 0);
    const shipping = count === 0 ? 0 : subtotal >= 149 ? 0 : 12;
    return { subtotal, count, shipping, total: subtotal + shipping };
  }

  function renderCart() {
    const { subtotal, count, shipping, total } = computeTotals();
    if (cartBadge) cartBadge.textContent = String(count);
    if (cartSubtotalEl) cartSubtotalEl.textContent = `$${subtotal}`;
    if (cartShippingEl) cartShippingEl.textContent = count === 0 ? "$0" : shipping === 0 ? "FREE" : `$${shipping}`;
    if (cartTotalEl) cartTotalEl.textContent = `$${total} USD`;
    if (checkoutBtn) checkoutBtn.disabled = count === 0;

    if (!cartItemsEl) return;
    if (cart.length === 0) {
      cartItemsEl.innerHTML = `<div class="cart-empty">Your Batch 0 reservation bag is empty.<br><br>Select a ZB-2 kit to configure your hardware order.</div>`;
      return;
    }

    cartItemsEl.innerHTML = cart
      .map(
        (c, idx) => `
      <div class="cart-item">
        <img src="${c.img}" alt="${c.name}" />
        <div>
          <div class="cart-item-title">${c.name}</div>
          <div class="cart-item-meta">${c.finish} · $${c.price} ea</div>
          <div class="qty-row">
            <button class="qty-btn" type="button" data-qty-delta="-1" data-idx="${idx}" aria-label="Decrease quantity">−</button>
            <span class="mono" style="font-size:0.8rem">${c.qty}</span>
            <button class="qty-btn" type="button" data-qty-delta="1" data-idx="${idx}" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <div class="mono" style="font-weight:700;font-size:0.9rem">$${c.price * c.qty}</div>
      </div>`
      )
      .join("");

    cartItemsEl.querySelectorAll("[data-qty-delta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.idx);
        const delta = Number(btn.dataset.qtyDelta);
        if (!cart[idx]) return;
        cart[idx].qty += delta;
        if (cart[idx].qty <= 0) cart.splice(idx, 1);
        saveCart();
        renderCart();
      });
    });
  }

  function buildOrderPayload() {
    const email = document.getElementById("checkoutEmail")?.value?.trim() || "";
    const region = document.getElementById("checkoutRegion")?.value || "US";
    const totals = computeTotals();
    return {
      product: "ZEMIZDAT Hardware",
      batch: "Batch-0-PreEVT",
      release_spec: "v0.7.0",
      currency: "USD",
      region,
      email: email || "(not provided)",
      items: cart.map(({ id, name, finish, qty, price }) => ({ id, name, finish, qty, unit_usd: price })),
      subtotal_usd: totals.subtotal,
      est_shipping_usd: totals.shipping,
      est_total_usd: totals.total,
      stripe_mode: window.ZEMIZDAT_STRIPE?.mode || "staged",
      generated_at: new Date().toISOString(),
    };
  }

  function openCheckoutModal() {
    if (cart.length === 0) return;
    drawer?.classList.remove("open");
    backdrop?.classList.add("open");
    modalWrap?.classList.add("open");
    modalWrap?.setAttribute("aria-hidden", "false");
    const totals = computeTotals();
    if (modalSummary) {
      modalSummary.textContent = `${totals.count} item(s) · Est. total $${totals.total} USD (No payment charged in staged mode)`;
    }
    if (manifestPre) {
      manifestPre.textContent = JSON.stringify(buildOrderPayload(), null, 2);
    }
  }

  checkoutBtn?.addEventListener("click", openCheckoutModal);

  checkoutForm?.addEventListener("input", () => {
    if (manifestPre) manifestPre.textContent = JSON.stringify(buildOrderPayload(), null, 2);
  });

  checkoutForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = buildOrderPayload();
    if (manifestPre) manifestPre.textContent = JSON.stringify(payload, null, 2);
    try {
      const result = await window.ZEMIZDAT_STRIPE.startCheckout(payload);
      if (!result.handled) {
        showToast("Batch 0 reservation manifest ready — Stripe checkout staged");
      }
    } catch (err) {
      showToast(`Checkout error: ${err.message}`);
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
    a.download = "zemizdat-zb2-batch0-reservation.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Downloaded reservation JSON");
  });

  renderCart();
})();
