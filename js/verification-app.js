(() => {
  "use strict";

  const UI = window.ALPHASORT_UI;
  if (!UI) return;

  UI.initTheme();
  UI.initMobileNav();

  const taxonomyEl = document.getElementById("vcTaxonomyGrid");
  const classBar = document.getElementById("vcClassFilters");
  const familyBar = document.getElementById("vcFamilyFilters");
  const searchEl = document.getElementById("vcSearch");
  const countEl = document.getElementById("vcClaimCount");
  const listEl = document.getElementById("vcClaimList");
  const disclosureEl = document.getElementById("vcDisclosureText");
  const updatedEl = document.getElementById("vcUpdatedAt");
  const dlBtn = document.getElementById("vcDownloadBtn");

  const CLASS_BADGE = {
    MEASURED_BENCH: "vc-badge-bench",
    SIMULATION: "vc-badge-sim",
    MATHEMATICAL_GUARANTEE: "vc-badge-math",
    MODELED_ESTIMATE: "vc-badge-model",
    ENGINEERING_TARGET: "vc-badge-target"
  };

  let registry = null;
  let catalog = null;
  let activeClass = "ALL";
  let activeFamily = "ALL";

  const vNameBySlug = new Map();
  const fNameById = new Map();
  const classLabelById = new Map();

  const renderTaxonomy = () => {
    if (!taxonomyEl || !registry) return;
    UI.clear(taxonomyEl);
    registry.evidence_classes.forEach((ec) => {
      classLabelById.set(ec.id, ec.label);
      const card = UI.el("article", "vc-tax-card");
      const head = UI.el("div", "vc-tax-head");
      head.appendChild(UI.el("span", `vc-badge ${CLASS_BADGE[ec.id] || ""}`, ec.label));
      const cnt = registry.claims.filter((c) => c.evidence_class === ec.id).length;
      head.appendChild(UI.el("span", "vc-tax-count", `${cnt} claim${cnt === 1 ? "" : "s"}`));
      card.appendChild(head);
      card.appendChild(UI.el("p", "vc-tax-desc", ec.description));
      taxonomyEl.appendChild(card);
    });
  };

  const renderFilterButtons = () => {
    if (classBar && registry) {
      UI.clear(classBar);
      const items = [{ id: "ALL", label: "All Evidence Classes" }, ...registry.evidence_classes];
      items.forEach((it) => {
        const b = UI.el("button", `filter-btn${it.id === activeClass ? " is-active" : ""}`, it.label);
        b.type = "button";
        b.setAttribute("data-vc-class", it.id);
        b.setAttribute("aria-pressed", String(it.id === activeClass));
        b.addEventListener("click", () => {
          activeClass = it.id;
          classBar.querySelectorAll("button").forEach((o) => {
            const on = o.getAttribute("data-vc-class") === activeClass;
            o.classList.toggle("is-active", on);
            o.setAttribute("aria-pressed", String(on));
          });
          renderClaims();
        });
        classBar.appendChild(b);
      });
    }

    if (familyBar && catalog) {
      UI.clear(familyBar);
      const famItems = [{ id: "ALL", name: "All Families" }, ...catalog.families];
      famItems.forEach((fam) => {
        const b = UI.el("button", `est-btn${fam.id === activeFamily ? " is-active" : ""}`, fam.name);
        b.type = "button";
        b.setAttribute("data-vc-family", fam.id);
        b.setAttribute("aria-pressed", String(fam.id === activeFamily));
        b.addEventListener("click", () => {
          activeFamily = fam.id;
          familyBar.querySelectorAll("button").forEach((o) => {
            const on = o.getAttribute("data-vc-family") === activeFamily;
            o.classList.toggle("is-active", on);
            o.setAttribute("aria-pressed", String(on));
          });
          renderClaims();
        });
        familyBar.appendChild(b);
      });
    }
  };

  const renderClaims = () => {
    if (!listEl || !registry) return;
    UI.clear(listEl);
    const q = searchEl ? searchEl.value.trim().toLowerCase() : "";
    const filtered = registry.claims.filter((c) => {
      const clsOk = activeClass === "ALL" || c.evidence_class === activeClass;
      const famOk = activeFamily === "ALL" || c.family === activeFamily;
      if (!clsOk || !famOk) return false;
      if (!q) return true;
      const hay = `${c.id} ${c.metric} ${c.scope} ${c.baseline} ${c.limitations} ${(c.verticals || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} of ${registry.claims.length} verified registry entries`;
    }

    if (!filtered.length) {
      listEl.appendChild(UI.el("p", "vc-empty", "No claims match the active filters. Reset filters or clear the search query."));
      return;
    }

    filtered.forEach((c) => {
      const card = UI.el("article", "vc-claim-card");
      card.id = c.id;

      const head = UI.el("div", "vc-claim-head");
      const idGroup = UI.el("div", "vc-claim-id-group");
      idGroup.appendChild(UI.el("span", "vc-claim-id", c.id));
      idGroup.appendChild(UI.el("span", `vc-badge ${CLASS_BADGE[c.evidence_class] || ""}`, classLabelById.get(c.evidence_class) || c.evidence_class));
      head.appendChild(idGroup);
      head.appendChild(UI.el("span", "vc-claim-fam", fNameById.get(c.family) || c.family));
      card.appendChild(head);

      card.appendChild(UI.el("h3", "vc-claim-metric", c.metric));

      const grid = UI.el("dl", "vc-claim-meta");
      const addRow = (label, val) => {
        const box = UI.el("div", "vc-meta-item");
        box.appendChild(UI.el("dt", "", label));
        box.appendChild(UI.el("dd", "", val));
        grid.appendChild(box);
      };
      addRow("Test Scope & Methodology", c.scope);
      addRow("Comparison Baseline", c.baseline);
      addRow("Known Limitations & Boundary", c.limitations);
      card.appendChild(grid);

      if (Array.isArray(c.verticals) && c.verticals.length) {
        const foot = UI.el("div", "vc-claim-links");
        foot.appendChild(UI.el("span", "vc-links-lbl", "Applicable Verticals:"));
        c.verticals.forEach((slug) => {
          const a = UI.el("a", "v-switch-pill", vNameBySlug.get(slug) || slug);
          a.href = `../verticals/${slug}/`;
          foot.appendChild(a);
        });
        card.appendChild(foot);
      }

      listEl.appendChild(card);
    });
  };

  const focusHashClaim = () => {
    const hash = window.location.hash ? window.location.hash.slice(1) : "";
    if (!hash) return;
    const target = document.getElementById(hash);
    if (target) {
      target.classList.add("is-highlighted");
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  if (searchEl) {
    searchEl.addEventListener("input", renderClaims);
  }

  if (dlBtn) {
    dlBtn.addEventListener("click", () => {
      if (!registry) return;
      UI.downloadText("alphasort-verification-registry.json", JSON.stringify(registry, null, 2), "application/json;charset=utf-8");
    });
  }

  Promise.all([
    fetch("../data/verification-registry.json?v=3.4.0").then((r) => r.json()),
    fetch("../data/catalog.json?v=3.4.0").then((r) => r.json())
  ])
    .then(([reg, cat]) => {
      registry = reg;
      catalog = cat;
      (cat.verticals || []).forEach((v) => vNameBySlug.set(v.slug, v.name));
      (cat.families || []).forEach((f) => fNameById.set(f.id, f.name));
      if (disclosureEl && reg.commercial_disclosure) {
        disclosureEl.textContent = reg.commercial_disclosure;
      }
      if (updatedEl && reg.updated_at) {
        updatedEl.textContent = `Registry Schema v${reg.schema_version} · Updated ${reg.updated_at}`;
      }
      renderTaxonomy();
      renderFilterButtons();
      renderClaims();
      focusHashClaim();
    })
    .catch(() => {
      if (listEl) {
        UI.clear(listEl);
        listEl.appendChild(UI.el("p", "vc-empty", "Unable to load machine-readable verification registry. Check local server availability."));
      }
    });
})();
