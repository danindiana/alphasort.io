#!/usr/bin/env python3
"""Static integrity, security, accessibility, performance, and stealth verifier for alphasort."""
from __future__ import annotations

import hashlib
import json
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
}

EXPECTED_VERTICALS = [
    "ZeroGhost", "VetoWall", "ClearCausal", "VoltMesh", "NeuroPulse",
    "SparseFlux", "KineticVeto", "FlowDeconflict", "GridGuard", "SliceCancel",
]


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
        self._in_script = False
        self._script_type: str | None = None
        self._script_has_src = False
        self._script_buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        amap = {k.lower(): (v or "") for k, v in attrs}

        if tag == "meta" and amap.get("http-equiv", "").lower() == "content-security-policy":
            self.has_csp = True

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
        return (ROOT / p.lstrip("/")).resolve()
    return (page_path.parent / p).resolve()


def audit_html(path: Path, errors: list[str]) -> None:
    rel_name = str(path.relative_to(ROOT))
    text = path.read_text(encoding="utf-8")
    p = PageAuditParser()
    p.feed(text)

    if not p.has_csp:
        errors.append(f"{rel_name}: missing Content-Security-Policy meta tag")
    if p.dup_ids:
        errors.append(f"{rel_name}: duplicate id(s): {p.dup_ids}")
    if p.inline_styles:
        errors.append(f"{rel_name}: inline style attribute(s) forbidden by CSP: {p.inline_styles}")
    if p.inline_handlers:
        errors.append(f"{rel_name}: inline event handler(s) forbidden by CSP: {p.inline_handlers}")
    if p.third_party_assets:
        errors.append(f"{rel_name}: third-party asset URL(s) forbidden: {p.third_party_assets}")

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
    node = shutil.which("node")
    if node:
        for jf in js_files:
            res = subprocess.run([node, "--check", str(jf)], capture_output=True, text=True)
            if res.returncode != 0:
                errors.append(f"{jf.name}: node --check failed:\n{res.stderr.strip()}")


def audit_stealth_and_budget(errors: list[str]) -> None:
    token_re = re.compile(r"[a-z0-9][a-z0-9_-]{1,31}")
    scan_exts = {".html", ".css", ".js", ".svg", ".xml", ".txt", ".md", ".rs"}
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

    # Validate WebAssembly binary header & size budget (<= 12 KB raw)
    wasm_path = ROOT / "assets" / "wasm" / "field.wasm"
    if not wasm_path.exists():
        errors.append("missing WebAssembly binary: assets/wasm/field.wasm")
    else:
        wbytes = wasm_path.read_bytes()
        if wbytes[:8] != b"\x00asm\x01\x00\x00\x00":
            errors.append("assets/wasm/field.wasm: invalid WebAssembly v1 magic header")
        if len(wbytes) > 12_288:
            errors.append(f"assets/wasm/field.wasm exceeds 12 KB budget ({len(wbytes)} bytes)")

    # Performance budget check: core render payload (HTML + CSS + JS + SVG + WASM) <= 110 KB (~21 KB gzipped)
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
        "assets/img/logo-mark.svg", "assets/img/favicon.svg", "assets/img/og-card.jpg",
        "assets/wasm/field.wasm", "wasm/field.rs",
    ]
    for name in required:
        if not (ROOT / name).exists():
            errors.append(f"missing required site file: {name}")

    cname = (ROOT / "CNAME").read_text(encoding="utf-8").strip()
    if cname != "www.alphasort.com":
        errors.append(f"unexpected CNAME content: {cname!r}")

    html_pages = [ROOT / "index.html", ROOT / "404.html"]
    for page in html_pages:
        audit_html(page, errors)

    audit_css(errors)
    audit_js(errors)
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
    print(f"alphasort stealth site verification OK: 2 HTML pages, 10/10 verticals, WASM field engine OK, {core_kb:.1f} KB core payload, CSP/ARIA/OPSEC clean")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
