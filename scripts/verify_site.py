#!/usr/bin/env python3
"""Static integrity, security, accessibility, performance, NDA vault, and stealth verifier for alphasort."""
from __future__ import annotations

import hashlib
import json
import math
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent

# Hashed non-public / legacy token guard (SHA-256 prefix-16 of lowercase tokens)
BLOCKED_TOKEN_HASHES = {
    "049996593204db48", "071617f2825ea54e", "07d66db12466e959", "088dddab142ba12e",
    "0b1ee4445f4c4e33", "0e45e069549f1275", "114ac620b57d8b1c", "14b719503dfc5ee2",
    "20144b194de5d882", "2301cf6444526934", "2bb4f94591701845", "2c77d2c01703a32e",
    "3128f8ac2988e171", "3d5f4f95cdb1cdfc", "3f488ffe5bd4a8c1", "47c38c22d6df51f8",
    "4b53707586d23aa6", "4c8e44ceee71782f", "4cd6b391db6a118b", "5010c6ff3d03df11",
    "547255832edbbe78", "59fec0cc7d5e5ca7", "5aa6ed3395477782", "5d26c8b7c5279c2a",
    "61b4331c6f20658c", "64d796a4905b356d", "66f13c0587ce326f", "6db7e65368c888e7",
    "6f91930b7e0d6f24", "7402dae1d49f3391", "75299ef1689f7a39", "7a41e6578151efb0",
    "7ba86164e531e57e", "7e068bbd23228106", "7fa3c632a2b01565", "843cce39191c6cf6",
    "8543c5324d038ec0", "85e999c924dc05df", "864d62b71e72e1a6", "8776f2c712fc6469",
    "99aa5c9f6067b30a", "9c2d941f01c2ad0e", "a31984e42d8c7ab5", "a613efdec303f0e2",
    "abe1a35a1d0ff352", "af1fd2cbaf26b605", "b20d384e86bb937d", "b25d00fbde36dbc3",
    "b5756475ff3fbc21", "baebeb3b0b8a4cc3", "bb15a1dcc6cb139c", "bcf0b7c08d82d98d",
    "c3f2ded2e6915c80", "c871dc1dcab70d1a", "ca8967f0863d0606", "cc3d18d4899c20d0",
    "cce4a2de03e82358", "d077068b1262657f", "d4237f983a65c2d2", "d70fa2214622ce0c",
    "d9ce55bcf38d0b4e", "dbeaf6661b3c9d4d", "df256730fcc47fa6", "e369b899c71aff60",
    "e399b161766378f6", "e767e712e17b0af0", "e7edd6da7bc67389", "e868c4707417d048",
    "eab352bcf88cdac9", "f56c7682ecec27e2", "f63d3c5f9000fd96", "f9ccd92bb6af4cb4",
    "ffd152f7fc92e0b2",
    # ACIP v1.2 strict disclosure-boundary hashes (protocol/hardware/crypto internals)
    "e2e0772eb86537a7", "4db04a37511f992b", "9540dda0b3a79170", "6d21a56c7e6078bd",
    "688c97867b816f28", "d9db3558fa99d3be", "325656f42902c2f8", "235e285376cb0d3b",
    "1b1fa0a5b7bf3356", "b248eae4f038c52f",
}

EXPECTED_VERTICALS = [
    "ZeroGhost", "VetoWall", "ClearCausal", "VoltMesh", "NeuroPulse",
    "SparseFlux", "KineticVeto", "FlowDeconflict", "GridGuard", "SliceCancel",
    "CausalFabric", "AgentGuard", "TensorLink", "QuantumWire",
]

VERTICAL_SLUGS = [
    "zeroghost", "vetowall", "clearcausal", "voltmesh", "neuropulse",
    "sparseflux", "kineticveto", "flowdeconflict", "gridguard", "slicecancel",
    "causalfabric", "agentguard", "tensorlink", "quantumwire",
]

ALL_VAULT_SLUGS = VERTICAL_SLUGS + ["portfolio", "protocol", "gateway", "harness", "mcp-docs", "wiki", "field-ops"]


class PageAuditParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: list[str] = []
        self.id_set: set[str] = set()
        self.dup_ids: list[str] = []
        self.inline_styles: list[str] = []
        self.inline_handlers: list[str] = []
        self.third_party_assets: list[str] = []
        self.local_refs: list[tuple[str, str]] = []
        self.fragment_refs: list[tuple[str, str]] = []
        self.id_refs: list[tuple[str, str]] = []
        self.headings: list[int] = []
        self.imgs: list[dict[str, str]] = []
        self.inline_scripts: list[tuple[str | None, str]] = []
        self.has_csp = False
        self.has_referrer = False
        self.robots_meta = ""
        self.body_vertical = ""
        self._in_script = False
        self._script_type: str | None = None
        self._script_has_src = False
        self._script_buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        amap = {k.lower(): (v or "") for k, v in attrs}

        if tag == "meta" and amap.get("http-equiv", "").lower() == "content-security-policy":
            self.has_csp = True
        if tag == "meta" and amap.get("name", "").lower() == "referrer":
            self.has_referrer = True
        if tag == "meta" and amap.get("name", "").lower() == "robots":
            self.robots_meta = amap.get("content", "").lower()
        if tag == "body" and "data-vertical" in amap:
            self.body_vertical = amap["data-vertical"]

        if "id" in amap and amap["id"]:
            ident = amap["id"]
            if ident in self.id_set:
                self.dup_ids.append(ident)
            self.id_set.add(ident)
            self.ids.append(ident)

        if "style" in amap:
            self.inline_styles.append(f"<{tag} style=...>")

        for k in amap:
            if k.startswith("on"):
                self.inline_handlers.append(f"<{tag} {k}=...>")

        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.headings.append(int(tag[1]))

        if tag == "img":
            self.imgs.append(amap)

        for ref_attr in ("aria-controls", "aria-labelledby", "for"):
            if ref_attr in amap and amap[ref_attr].strip():
                for tok in amap[ref_attr].split():
                    self.id_refs.append((f"<{tag} {ref_attr}>", tok))

        if tag == "a" and "href" in amap:
            href = amap["href"].strip()
            if href.startswith("#") and len(href) > 1:
                self.fragment_refs.append((f"<a href={href}>", href[1:]))
            elif href and not href.startswith(("http://", "https://", "mailto:", "#")):
                self.local_refs.append((f"<a href={href}>", href))

        if tag == "script":
            self._in_script = True
            self._script_type = amap.get("type") or None
            self._script_has_src = "src" in amap
            self._script_buf = []
            if "src" in amap:
                src = amap["src"].strip()
                if src.startswith(("http://", "https://", "//")):
                    self.third_party_assets.append(f"<script src={src}>")
                else:
                    self.local_refs.append((f"<script src={src}>", src))

        if tag == "link" and "href" in amap:
            rel = amap.get("rel", "").lower()
            href = amap["href"].strip()
            if rel != "canonical":
                if href.startswith(("http://", "https://", "//")):
                    self.third_party_assets.append(f"<link rel={rel} href={href}>")
                elif href:
                    self.local_refs.append((f"<link rel={rel} href={href}>", href))

        if tag == "img" and "src" in amap:
            src = amap["src"].strip()
            if src.startswith(("http://", "https://", "//")):
                self.third_party_assets.append(f"<img src={src}>")
            elif src:
                self.local_refs.append((f"<img src={src}>", src))

    def handle_data(self, data: str) -> None:
        if self._in_script and not self._script_has_src:
            self._script_buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == "script" and self._in_script:
            if not self._script_has_src:
                self.inline_scripts.append((self._script_type, "".join(self._script_buf)))
            self._in_script = False
            self._script_type = None
            self._script_has_src = False
            self._script_buf = []


def resolve_local(url: str, page_path: Path) -> Path:
    parsed = urlparse(url)
    p = parsed.path
    if not p or p == "/":
        return (ROOT / "index.html").resolve()
    if p.startswith("/"):
        target = (ROOT / p.lstrip("/")).resolve()
    else:
        target = (page_path.parent / p).resolve()
    if target.is_dir():
        return (target / "index.html").resolve()
    return target


def shannon_entropy(data: bytes) -> float:
    if not data:
        return 0.0
    counts = [0] * 256
    for b in data:
        counts[b] += 1
    n = len(data)
    ent = 0.0
    for c in counts:
        if c:
            p = c / n
            ent -= p * math.log2(p)
    return ent


def audit_html(path: Path, errors: list[str], expected_vertical: str | None = None) -> None:
    rel_name = str(path.relative_to(ROOT))
    text = path.read_text(encoding="utf-8")
    p = PageAuditParser()
    p.feed(text)

    if not p.has_csp:
        errors.append(f"{rel_name}: missing Content-Security-Policy meta tag")
    if not p.has_referrer:
        errors.append(f"{rel_name}: missing <meta name=\"referrer\"> privacy policy tag")
    if p.dup_ids:
        errors.append(f"{rel_name}: duplicate id(s): {p.dup_ids}")
    if p.inline_styles:
        errors.append(f"{rel_name}: inline style attribute(s) forbidden by CSP: {p.inline_styles}")
    if p.inline_handlers:
        errors.append(f"{rel_name}: inline event handler(s) forbidden by CSP: {p.inline_handlers}")
    if p.third_party_assets:
        errors.append(f"{rel_name}: third-party asset URL(s) forbidden: {p.third_party_assets}")

    if expected_vertical is not None:
        if "noindex" not in p.robots_meta:
            errors.append(f"{rel_name}: NDA vertical page must include <meta name=\"robots\" content=\"noindex, nofollow\">")
        if p.body_vertical != expected_vertical:
            errors.append(f"{rel_name}: expected body data-vertical={expected_vertical!r}, got {p.body_vertical!r}")

    for stype, body in p.inline_scripts:
        if stype != "application/ld+json":
            errors.append(f"{rel_name}: executable inline <script> (type={stype!r}) forbidden by CSP")
        else:
            try:
                json.loads(body)
            except json.JSONDecodeError as exc:
                errors.append(f"{rel_name}: invalid JSON-LD block: {exc}")

    for ctx, frag in p.fragment_refs:
        if frag not in p.id_set:
            errors.append(f"{rel_name}: broken fragment target {ctx} -> #{frag}")

    for ctx, ref in p.id_refs:
        if ref not in p.id_set:
            errors.append(f"{rel_name}: broken ID reference {ctx} -> {ref}")

    for ctx, ref in p.local_refs:
        target = resolve_local(ref, path)
        try:
            target.relative_to(ROOT)
        except ValueError:
            errors.append(f"{rel_name}: path escapes site root: {ctx}")
            continue
        if not target.exists():
            errors.append(f"{rel_name}: missing local asset {ctx} -> {target.relative_to(ROOT)}")

    h1_count = p.headings.count(1)
    if h1_count != 1:
        errors.append(f"{rel_name}: expected exactly 1 <h1>, found {h1_count}")
    prev = 0
    for lvl in p.headings:
        if prev and lvl > prev + 1:
            errors.append(f"{rel_name}: skipped heading level h{prev} -> h{lvl}")
        prev = lvl

    for img in p.imgs:
        src = img.get("src", "(no src)")
        if not img.get("alt", "").strip():
            errors.append(f"{rel_name}: <img> missing non-empty alt: {src}")
        if not img.get("width") or not img.get("height"):
            errors.append(f"{rel_name}: <img> missing explicit width/height: {src}")


def audit_css(errors: list[str]) -> None:
    url_re = re.compile(r"url\((['\"]?)([^)'\"]+)\1\)")
    for css_path in sorted((ROOT / "css").glob("*.css")):
        text = css_path.read_text(encoding="utf-8")
        for _, u in url_re.findall(text):
            u = u.strip()
            if u.startswith("data:"):
                continue
            if u.startswith(("http://", "https://", "//")):
                errors.append(f"{css_path.name}: third-party CSS url() forbidden: {u}")
                continue
            target = (css_path.parent / urlparse(u).path).resolve()
            if not target.exists():
                errors.append(f"{css_path.name}: missing local CSS asset: {u}")


def audit_js(errors: list[str]) -> None:
    js_files = sorted((ROOT / "js").glob("*.js"))
    if not js_files:
        errors.append("no JS files found under js/")
        return
    sink_re = re.compile(r"\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|DOMParser|srcdoc)\b")
    for jf in js_files:
        txt = jf.read_text(encoding="utf-8")
        if "zero-knowledge" in txt.lower():
            errors.append(f"{jf.name}: inaccurate 'zero-knowledge' terminology detected")
        for lineno, line in enumerate(txt.splitlines(), 1):
            stripped = line.strip()
            if stripped.startswith(("//", "/*", "*")):
                continue
            m = sink_re.search(line)
            if m:
                errors.append(f"{jf.name}:{lineno}: forbidden DOM/eval sink {m.group(0)} detected")
    node = shutil.which("node")
    if node:
        for jf in js_files:
            res = subprocess.run([node, "--check", str(jf)], capture_output=True, text=True)
            if res.returncode != 0:
                errors.append(f"{jf.name}: node --check failed:\n{res.stderr.strip()}")


def audit_nda_vaults(errors: list[str]) -> None:
    vault_dir = ROOT / "assets" / "vault"
    keyring_path = vault_dir / "keyring.json"
    if not keyring_path.exists():
        errors.append("missing NDA vault keyring: assets/vault/keyring.json")
    else:
        try:
            kr = json.loads(keyring_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"assets/vault/keyring.json: invalid JSON: {exc}")
            kr = {}
        if kr.get("vault_format") != "ASV1" or kr.get("kdf") != "PBKDF2-SHA256":
            errors.append("assets/vault/keyring.json: unexpected vault_format or kdf")
        if int(kr.get("iterations", 0)) < 310_000:
            errors.append("assets/vault/keyring.json: PBKDF2 iterations below OWASP 310,000 minimum")
        if kr.get("verticals") != VERTICAL_SLUGS:
            errors.append("assets/vault/keyring.json: verticals list mismatch")
        kr_raw = keyring_path.read_text(encoding="utf-8")
        if "AS-NDA-" in kr_raw:
            errors.append("assets/vault/keyring.json: raw NDA token leaked in public keyring!")

    seen_ivs: set[str] = set()
    if keyring_path.exists():
        kr_obj = json.loads(keyring_path.read_text(encoding="utf-8"))
        for slot in kr_obj.get("slots", []):
            m_iv = (slot.get("meta") or {}).get("iv", "")
            if m_iv in seen_ivs:
                errors.append(f"assets/vault/keyring.json: duplicate AES-GCM meta IV in slot {slot.get('slot_id')}")
            seen_ivs.add(m_iv)
            for s_slug, wk in (slot.get("keys") or {}).items():
                k_iv = (wk or {}).get("iv", "")
                if k_iv in seen_ivs:
                    errors.append(f"assets/vault/keyring.json: duplicate AES-GCM key IV in {slot.get('slot_id')}:{s_slug}")
                seen_ivs.add(k_iv)

    for slug in ALL_VAULT_SLUGS:
        vp = vault_dir / f"{slug}.vault"
        if not vp.exists():
            errors.append(f"missing encrypted NDA vault: assets/vault/{slug}.vault")
            continue
        vbytes = vp.read_bytes()
        if len(vbytes) < 1024 or vbytes[:4] != b"ASV1":
            errors.append(f"assets/vault/{slug}.vault: invalid ASV1 header or truncated file")
            continue
        v_iv = vbytes[8:20].hex()
        if v_iv in seen_ivs:
            errors.append(f"assets/vault/{slug}.vault: duplicate AES-GCM IV detected!")
        seen_ivs.add(v_iv)
        if b"\x00asm" in vbytes:
            errors.append(f"assets/vault/{slug}.vault: unencrypted WebAssembly header detected!")
        if slug.encode("utf-8") in vbytes:
            errors.append(f"assets/vault/{slug}.vault: plaintext vault slug detected inside vault!")
        ent = shannon_entropy(vbytes[20:])
        if ent < 7.85:
            errors.append(f"assets/vault/{slug}.vault: ciphertext entropy too low ({ent:.3f} bits/B)")


def audit_stealth_and_budget(errors: list[str]) -> None:
    token_re = re.compile(r"[a-z0-9][a-z0-9_-]{1,31}")
    scan_exts = {".html", ".css", ".js", ".svg", ".xml", ".txt", ".md", ".rs", ".json"}
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file() or ".git" in path.parts or path.name == "verify_site.py":
            continue
        if path.suffix.lower() not in scan_exts:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore").lower()
        for tok in set(token_re.findall(text)):
            digest = hashlib.sha256(tok.encode("utf-8")).hexdigest()[:16]
            if digest in BLOCKED_TOKEN_HASHES:
                errors.append(f"{path.relative_to(ROOT)}: blocked stealth/legacy token detected (hash={digest})")

    # Confirm all 10 verticals appear cleanly on index.html
    index_text = (ROOT / "index.html").read_text(encoding="utf-8")
    for vname in EXPECTED_VERTICALS:
        if vname not in index_text:
            errors.append(f"index.html: missing expected vertical {vname}")

    # Validate public WebAssembly field & synthetic sandbox binaries (<= 12 KB raw each)
    for wasm_name in ("field.wasm", "sandbox.wasm"):
        wp = ROOT / "assets" / "wasm" / wasm_name
        if not wp.exists():
            errors.append(f"missing WebAssembly binary: assets/wasm/{wasm_name}")
        else:
            wbytes = wp.read_bytes()
            if wbytes[:8] != b"\x00asm\x01\x00\x00\x00":
                errors.append(f"assets/wasm/{wasm_name}: invalid WebAssembly v1 magic header")
            if len(wbytes) > 12_288:
                errors.append(f"assets/wasm/{wasm_name} exceeds 12 KB budget ({len(wbytes)} bytes)")
    wasm_path = ROOT / "assets" / "wasm" / "field.wasm"

    # Enforce security terminology accuracy (S-01: never claim "zero-knowledge" on client-side AES-GCM vaults)
    for html_path in sorted(ROOT.rglob("*.html")):
        if ".git" in html_path.parts:
            continue
        if "zero-knowledge" in html_path.read_text(encoding="utf-8").lower():
            errors.append(f"{html_path.relative_to(ROOT)}: inaccurate 'zero-knowledge' terminology detected")

    # Validate machine-readable catalog & verification-registry cross-references
    cat_path = ROOT / "data" / "catalog.json"
    reg_path = ROOT / "data" / "verification-registry.json"
    if cat_path.exists() and reg_path.exists():
        cat = json.loads(cat_path.read_text(encoding="utf-8"))
        reg = json.loads(reg_path.read_text(encoding="utf-8"))
        cat_slugs = [v["slug"] for v in cat.get("verticals", [])]
        if cat_slugs != VERTICAL_SLUGS:
            errors.append("data/catalog.json: verticals slug list mismatch")
        if len(cat.get("families", [])) != 4:
            errors.append("data/catalog.json: expected exactly 4 product families")
        ec_ids = {e["id"] for e in reg.get("evidence_classes", [])}
        if len(ec_ids) != 5:
            errors.append("data/verification-registry.json: expected exactly 5 evidence classes")
        clm_ids = {c["id"] for c in reg.get("claims", [])}
        for v in cat.get("verticals", []):
            for cid in v.get("claim_ids", []):
                if cid not in clm_ids:
                    errors.append(f"data/catalog.json: vertical {v['slug']} references unknown claim {cid}")
        for c in reg.get("claims", []):
            if c.get("evidence_class") not in ec_ids:
                errors.append(f"data/verification-registry.json: claim {c['id']} has invalid evidence_class")
            for vs in c.get("verticals", []):
                if vs not in VERTICAL_SLUGS:
                    errors.append(f"data/verification-registry.json: claim {c['id']} references unknown vertical {vs}")

    # Confirm robots.txt blocks crawling NDA vertical/showcase portals and encrypted vaults
    robots_txt = (ROOT / "robots.txt").read_text(encoding="utf-8")
    if (
        "Disallow: /verticals/" not in robots_txt
        or "Disallow: /protocol/" not in robots_txt
        or "Disallow: /gateway/" not in robots_txt
        or "Disallow: /harness/" not in robots_txt
        or "Disallow: /mcp-docs/" not in robots_txt
        or "Disallow: /wiki/" not in robots_txt
        or "Disallow: /field-ops/" not in robots_txt
        or "Disallow: /assets/vault/" not in robots_txt
        or "Disallow: /docs/" not in robots_txt
        or "Disallow: /scripts/" not in robots_txt
    ):
        errors.append("robots.txt: must Disallow /verticals/, /protocol/, /gateway/, /harness/, /mcp-docs/, /wiki/, /assets/vault/, /docs/, and /scripts/")

    # Performance budget check: landing page core render payload <= 110 KB (~21 KB gzipped)
    core_files = [
        ROOT / "index.html",
        ROOT / "css" / "fonts.css",
        ROOT / "css" / "styles.css",
        ROOT / "js" / "config.js",
        ROOT / "js" / "app.js",
        ROOT / "assets" / "img" / "logo-mark.svg",
        wasm_path,
    ]
    core_bytes = sum(f.stat().st_size for f in core_files if f.exists())
    if core_bytes > 110_000:
        errors.append(f"core render payload exceeds 110 KB fast-load budget ({core_bytes} bytes)")


def main() -> int:
    errors: list[str] = []

    required = [
        "index.html", "404.html", "CNAME", ".nojekyll", "robots.txt", "sitemap.xml", "keybase.txt",
        "verification/index.html", "data/catalog.json", "data/verification-registry.json",
        "assets/img/logo-mark.svg", "assets/img/favicon.svg", "assets/img/og-card.jpg",
        "assets/wasm/field.wasm", "wasm/field.rs", "assets/wasm/sandbox.wasm", "wasm/sandbox.rs",
        "css/vertical.css", "css/products.css", "css/live-agent.css", "css/mcp-docs.css", "css/wiki.css", "css/field-ops.css", "js/ui-core.js", "js/sandbox-app.js", "js/verification-app.js",
        "js/nda-vault.js", "js/vertical-app.js", "js/product-app.js", "js/live-agent.js", "js/telemetry.js", "js/portfolio-app.js", "js/protocol-app.js", "js/mcp-docs-app.js", "js/wiki-app.js", "js/field-ops-app.js",
        "verticals/index.html", "protocol/index.html", "gateway/index.html", "harness/index.html", "mcp-docs/index.html", "wiki/index.html", "field-ops/index.html", "assets/vault/keyring.json",
    ] + [f"verticals/{s}/index.html" for s in VERTICAL_SLUGS] + [f"verticals/{s}/products/index.html" for s in VERTICAL_SLUGS] + [f"assets/vault/{s}.vault" for s in ALL_VAULT_SLUGS]

    for name in required:
        if not (ROOT / name).exists():
            errors.append(f"missing required site file: {name}")

    cname = (ROOT / "CNAME").read_text(encoding="utf-8").strip()
    if cname != "www.alphasort.com":
        errors.append(f"unexpected CNAME content: {cname!r}")

    audit_html(ROOT / "index.html", errors)
    audit_html(ROOT / "404.html", errors)
    ver_page = ROOT / "verification" / "index.html"
    if ver_page.exists():
        audit_html(ver_page, errors)
    port_page = ROOT / "verticals" / "index.html"
    if port_page.exists():
        audit_html(port_page, errors, expected_vertical="portfolio")
    for sc_slug in ("protocol", "gateway", "harness", "mcp-docs", "wiki", "field-ops"):
        sc_page = ROOT / sc_slug / "index.html"
        if sc_page.exists():
            audit_html(sc_page, errors, expected_vertical=sc_slug)
    for slug in VERTICAL_SLUGS:
        vpage = ROOT / "verticals" / slug / "index.html"
        if vpage.exists():
            audit_html(vpage, errors, expected_vertical=slug)
        ppage = ROOT / "verticals" / slug / "products" / "index.html"
        if ppage.exists():
            audit_html(ppage, errors, expected_vertical=slug)

    audit_css(errors)
    audit_js(errors)
    audit_nda_vaults(errors)
    audit_stealth_and_budget(errors)

    if errors:
        print(f"SITE VERIFICATION FAILED ({len(errors)} error(s)):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    core_kb = sum(
        (ROOT / p).stat().st_size
        for p in ("index.html", "css/fonts.css", "css/styles.css", "js/config.js", "js/app.js", "assets/img/logo-mark.svg", "assets/wasm/field.wasm")
    ) / 1024.0
    print(
        f"alphasort stealth site verification OK: {len(VERTICAL_SLUGS) * 2 + 10} HTML pages (Verification Center + {len(VERTICAL_SLUGS)}/{len(VERTICAL_SLUGS)} NDA vertical demos + {len(VERTICAL_SLUGS)}/{len(VERTICAL_SLUGS)} NDA product stack pages + Executive Data Room + 6 Dedicated Showcases/Docs/Wiki/Field-Ops, "
        f"ASV1 AES-256-GCM entropy > 7.85), WASM field+sandbox engines OK, {core_kb:.1f} KB landing core payload, "
        f"CSP/ARIA/OPSEC clean"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
