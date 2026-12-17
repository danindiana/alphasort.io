#!/usr/bin/env python3
"""Static integrity, security, accessibility, and asset verifier for alphasort-site."""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent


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
        self.private_repo_links: list[str] = []
        self._in_script = False
        self._script_type: str | None = None
        self._script_has_src = False
        self._script_buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        amap = {k.lower(): (v or "") for k, v in attrs}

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
            if href.startswith("https://github.com/danindiana/zemizdat"):
                self.private_repo_links.append(href)
            elif href.startswith("#") and len(href) > 1:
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

    if p.dup_ids:
        errors.append(f"{rel_name}: duplicate id(s): {p.dup_ids}")
    if p.inline_styles:
        errors.append(f"{rel_name}: inline style attribute(s) forbidden by CSP: {p.inline_styles}")
    if p.inline_handlers:
        errors.append(f"{rel_name}: inline event handler(s) forbidden by CSP: {p.inline_handlers}")
    if p.third_party_assets:
        errors.append(f"{rel_name}: third-party asset URL(s) forbidden: {p.third_party_assets}")
    if p.private_repo_links:
        errors.append(f"{rel_name}: dead private-repo GitHub link(s) found (mirror locally instead): {p.private_repo_links}")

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
    node = shutil.which("node")
    if node:
        for jf in js_files:
            res = subprocess.run([node, "--check", str(jf)], capture_output=True, text=True)
            if res.returncode != 0:
                errors.append(f"{jf.name}: node --check failed:\n{res.stderr.strip()}")
    else:
        errors.append("node binary not found; cannot run JS syntax check")

    # Verify every asset path referenced in js/store.js exists on disk
    store_text = (ROOT / "js" / "store.js").read_text(encoding="utf-8")
    for m in re.finditer(r"assets/img/[A-Za-z0-9._-]+", store_text):
        rel = m.group(0)
        if not (ROOT / rel).exists():
            errors.append(f"js/store.js: missing referenced image asset {rel}")


def main() -> int:
    errors: list[str] = []

    required = ["index.html", "404.html", "CNAME", ".nojekyll", "robots.txt", "sitemap.xml", "keybase.txt"]
    for name in required:
        if not (ROOT / name).exists():
            errors.append(f"missing required site file: {name}")

    cname = (ROOT / "CNAME").read_text(encoding="utf-8").strip()
    if cname != "www.alphasort.com":
        errors.append(f"unexpected CNAME content: {cname!r}")

    html_pages = [ROOT / "index.html", ROOT / "404.html"] + sorted((ROOT / "docs").glob("*.html"))
    if len(html_pages) < 3:
        errors.append("expected mirrored HTML pages under docs/")
    for page in html_pages:
        audit_html(page, errors)

    audit_css(errors)
    audit_js(errors)

    if errors:
        print(f"SITE VERIFICATION FAILED ({len(errors)} error(s)):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(f"alphasort-site verification OK: {len(html_pages)} HTML pages, CSP/ARIA/headings/assets/CSS/JS all clean")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
