#!/usr/bin/env python3
"""Mirror authoritative engineering docs, specs, BOMs, and licenses from ../src/ into docs/.

Zero external dependencies. Produces strict-CSP (script-src 'none'), self-hosted HTML pages
with monotonic heading hierarchies, responsive tables, and zero broken/private-repo links.
"""
from __future__ import annotations

import csv
import html
import json
import os
import posixpath
import re
import shutil
import sys
from pathlib import Path

SITE_ROOT = Path(__file__).resolve().parent.parent
SRC_ROOT = SITE_ROOT.parent / "src"
DOCS_DIR = SITE_ROOT / "docs"
FILES_DIR = DOCS_DIR / "files"
SITE_VERSION = "0.9.3"
TODAY = "2026-12-17"

# (slug, src_rel_path, nav_group, nav_label, page_title, description)
DOC_SPECS: list[tuple[str, str, str, str, str, str]] = [
    (
        "zb2-design",
        "zb2/DESIGN.md",
        "ZB-2 Pocket Node",
        "ZB-2 Architecture & Power Tree",
        "ZB-2 Hardware Architecture & Power Tree",
        "Ezurio BL54L15 (nRF54L15), nPM1300 PMIC power tree, crystal CFO re-trim (zm_cfo), and E-RF2 design.",
    ),
    (
        "zb2-enclosure",
        "zb2/enclosure/ENCLOSURE_SPEC.md",
        "ZB-2 Pocket Node",
        "ZB-2 Enclosure Spec (Rev 0.4)",
        "ZB-2 Rev 0.4 Pocket Enclosure Specification",
        "60.0 x 67.5 x 20.4 mm support-free OpenSCAD enclosure, RF clearances, guarded keys, and TPU seals.",
    ),
    (
        "zb2-printing",
        "zb2/enclosure/3D_PRINTING_GUIDE.md",
        "ZB-2 Pocket Node",
        "ZB-2 3D Printing & DIY Guide",
        "ZB-2 3D Printing & DIY Assembly Guide",
        "Support-free FDM/MJF slicer settings, non-conductive filament rules, and DIY strain-relief assembly.",
    ),
    (
        "zb2-pcb-spec",
        "zb2/manufacturing/PCB_FAB_AND_ASSEMBLY_SPEC.md",
        "ZB-2 Pocket Node",
        "ZB-2 PCB Fab & SMT Spec",
        "ZB-2 Rev 0.3 PCB Fabrication & Assembly Spec",
        "4-layer ENIG stackup, IPC-4761 Type VI/VII vias, AXI rules, and zero-serial privacy rules.",
    ),
    (
        "zb2-bom",
        "zb2/manufacturing/MASTER_BOM_AVL.csv",
        "ZB-2 Pocket Node",
        "ZB-2 Master BOM & AVL (CSV)",
        "ZB-2 Rev 0.3 Indented Master BOM & AVL",
        "71 L1 PCBA components + 14 L2 box-build/packaging items with primary MPNs and approved alternates.",
    ),
    (
        "zb2-cost-model",
        "zb2/manufacturing/COST_MODEL.md",
        "ZB-2 Pocket Node",
        "ZB-2 Landed Cost & Margin Model",
        "ZB-2 Unit Economics, NRE & Landed Cost Model",
        "Pre-EVT landed COGS estimates across EVT/DVT/PVT/1k/5k tiers, NRE budget, and contribution margin check.",
    ),
    (
        "zb2-compliance",
        "zb2/manufacturing/CERTIFICATION_AND_COMPLIANCE.md",
        "ZB-2 Pocket Node",
        "FCC / CE / UN 38.3 Compliance",
        "ZEMIZDAT Regulatory, Radio & Battery Compliance Plan",
        "FCC Part 15, ISED, CE RED, UKCA, Bluetooth SIG, Ezurio INTCAP review, and UN 38.3 / UN 3481 plan.",
    ),
    (
        "zb-es4",
        "zb_es4/README.md",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 Overview",
        "ZEMIZDAT ZB-ES-4 Enhanced Security Flagship",
        "All-in-one ZB-2 pocket broadcast node + isolated Dual-TRNG coprocessor (avalanche + STM32U575).",
    ),
    (
        "zb-es4-design",
        "zb_es4/DESIGN.md",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 Dual-Domain Design",
        "ZB-ES-4 Dual-Domain Architecture Specification",
        "Domain A/B power & EMI isolation, differential avalanche core, STM32U575 SPI bridge, and wipe semantics.",
    ),
    (
        "zb-es4-characterization",
        "zb_es4/CHARACTERIZATION_PLAN.md",
        "ZB-ES-4 Flagship",
        "EVT Characterization Plan",
        "ZB-ES-4 EVT Physical Characterization Plan",
        "Required thermal, voltage glitch, near-field EMI, BLE-TX coexistence (CHAR-COEX), and manipulation tests.",
    ),
    (
        "zb-es4-cad",
        "zb_es4/cad/README.md",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 KiCad 7 PCB (Rev 0.2)",
        "ZB-ES-4 Rev 0.2 4-Layer KiCad 7 CAD Package",
        "72 x 44 mm 4-layer matte-obsidian ENIG PCB (115 designators, 0 DRC errors, 0 unconnected pads).",
    ),
    (
        "zb-es4-enclosure",
        "zb_es4/enclosure/ENCLOSURE_SPEC.md",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 Enclosure Spec (Rev 0.3)",
        "ZB-ES-4 Rev 0.3 Solid Pocket Enclosure Spec",
        "82 x 88 x 21 mm support-free solid PA12 pocket shell, 1:1 aligned guarded switches, and captive TPU seals.",
    ),
    (
        "zb-es4-firmware",
        "zb_es4/firmware/README.md",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 Reproducible Firmware",
        "ZB-ES-4 Auditable Reproducible C99 Firmware",
        "SHA-512/SHA-256 conditioning, SP 800-90B-style RCT/APT health tests, fail-closed lockout, and ES4H bridge.",
    ),
    (
        "zb-es4-host-bridge",
        "zb_es4/host_bridge/README.md",
        "ZB-ES-4 Flagship",
        "USB-C Desktop Entropy Bridge",
        "ZB-ES-4 Wired USB-C Desktop & Server Entropy Bridge",
        "ES4H v1 CRC-32 framed USB-UART entropy client for /dev/random, rngd, Unix sockets, and offline keygen.",
    ),
    (
        "zb-es4-pcb-spec",
        "zb_es4/manufacturing/PCB_FAB_AND_ASSEMBLY_SPEC.md",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 PCB Fab & SMT Spec",
        "ZB-ES-4 Rev 0.2 PCB Fabrication & Assembly Spec",
        "4-layer ENIG spec, matched MMBT3904 lot rule, NW avalanche bay wash, AXI rules, and strict R8 DNP.",
    ),
    (
        "zb-es4-bom",
        "zb_es4/manufacturing/MASTER_BOM_AVL.csv",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 Master BOM & AVL (CSV)",
        "ZB-ES-4 Rev 0.2 Indented Master BOM & AVL",
        "115 L1 PCB designators + L2 mechanical/packaging items with primary MPNs and approved alternates.",
    ),
    (
        "zb-es4-cost-model",
        "zb_es4/manufacturing/COST_MODEL.md",
        "ZB-ES-4 Flagship",
        "ZB-ES-4 Landed Cost Model",
        "ZB-ES-4 Unit Economics, NRE & Landed Cost Model",
        "Pre-EVT landed COGS estimates for ZB-ES-4 across EVT/DVT/PVT/1k/5k tiers and contribution margin check.",
    ),
    (
        "storage",
        "03_protocol/storage.md",
        "Protocol, Software & Trust",
        "Crash-Safe SPI NOR Storage",
        "ZEMIZDAT Crash-Safe Append-Only SPI NOR Storage",
        "Formal invariants I1-I10, power-cut-safe append-only log, delete tombstones, and GC verification.",
    ),
    (
        "arduino-zemizdat",
        "arduino/Zemizdat/README.md",
        "Protocol, Software & Trust",
        "Arduino IDE Library (Zemizdat)",
        "Zemizdat Arduino IDE Library (Cross-Platform)",
        "Installable Arduino/PlatformIO library wrapping zm_core and ZB-ES-4 wired UART/SPI entropy client.",
    ),
    (
        "datasheets",
        "datasheets/README.md",
        "Protocol, Software & Trust",
        "Component Datasheets Index",
        "ZEMIZDAT Component Datasheets & Reference Links",
        "Manufacturer datasheets for Ezurio BL54L15, Nordic nRF54L15/nPM1300, Macronix NOR, ST LSM6DSV16X, STM32U5.",
    ),
    (
        "licensing",
        "LICENSING.md",
        "Protocol, Software & Trust",
        "Open Licenses (CERN-OHL-P)",
        "ZEMIZDAT Open Hardware, Software & Docs Licensing",
        "CERN-OHL-P-2.0 for hardware/CAD, Apache-2.0 for firmware/tools, CC-BY-4.0 for documentation.",
    ),
    (
        "security",
        "SECURITY.md",
        "Protocol, Software & Trust",
        "Security Policy & Disclosures",
        "ZEMIZDAT Security Policy & Threat Model Boundaries",
        "Vulnerability disclosure guidelines, pre-EVT scope, and protocol privacy boundaries.",
    ),
]

RAW_FILES: list[tuple[str, str]] = [
    ("zb2/manufacturing/MASTER_BOM_AVL.csv", "zb2-master-bom-avl.csv"),
    ("zb_es4/manufacturing/MASTER_BOM_AVL.csv", "zb-es4-master-bom-avl.csv"),
    ("LICENSES/CERN-OHL-P-2.0.txt", "CERN-OHL-P-2.0.txt"),
    ("LICENSES/Apache-2.0.txt", "Apache-2.0.txt"),
    ("LICENSES/CC-BY-4.0.txt", "CC-BY-4.0.txt"),
]

# Repo image basename -> (site asset relative to docs/, width, height)
HOSTED_IMAGES: dict[str, tuple[str, int, int]] = {
    "zb2_enclosure_iso.png": ("../assets/img/zb2-cad-iso.png", 1600, 1100),
    "zb2_enclosure_exploded.png": ("../assets/img/zb2-cad-exploded.png", 1600, 1200),
    "zb2_enclosure_internal.png": ("../assets/img/zb2-cad-internal.png", 1600, 1100),
    "zb2_enclosure_ports_covered.png": ("../assets/img/zb2-cad-ports.png", 1600, 1100),
    "zb2_enclosure_drawing_sheet2.png": ("../assets/img/zb2-enclosure-drawing.png", 2400, 1680),
    "zb2_3d_iso_top.png": ("../assets/img/zb2-pcb-3d.png", 2400, 1350),
    "zb2_3d_iso_bottom.png": ("../assets/img/zb2-pcb-3d-bottom.png", 2400, 1350),
    "zb_es4_3d_iso_top.png": ("../assets/img/zbes4-pcb-3d.png", 2400, 1500),
    "zb_es4_3d_iso_bottom.png": ("../assets/img/zbes4-pcb-bottom.png", 2400, 1500),
    "zb_es4_enclosure_iso.png": ("../assets/img/zbes4-cad-iso.png", 1600, 1100),
    "zb_es4_enclosure_exploded.png": ("../assets/img/zbes4-cad-exploded.png", 1600, 1100),
    "zb_es4_enclosure_internal.png": ("../assets/img/zbes4-cad-internal.png", 1600, 1100),
    "zb_es4_enclosure_cutaway.png": ("../assets/img/zbes4-cad-cutaway.png", 1600, 1100),
}

SRC_TO_SLUG = {src: f"{slug}.html" for slug, src, *_ in DOC_SPECS}
RAW_TO_DEST = {src: f"files/{dest}" for src, dest in RAW_FILES}


def resolve_repo_target(raw_target: str, current_src_rel: str) -> tuple[str | None, bool]:
    """Return (href_or_None, is_external) for a link inside a repo markdown file."""
    target = raw_target.strip()
    if not target or target.startswith("#"):
        return None, False
    if target.startswith("mailto:"):
        return target, True

    # Rewrite private GitHub repo links to mirrored local pages when possible
    gh_prefix = "https://github.com/danindiana/zemizdat"
    if target.startswith(gh_prefix):
        rest = target[len(gh_prefix):].lstrip("/")
        if not rest:
            return "index.html", False
        if rest.startswith("releases"):
            return "release-v0.9.3.html", False
        m = re.match(r"^(?:blob|tree)/main/(.+?)(?:#.*)?$", rest)
        if m:
            repo_path = m.group(1).rstrip("/")
            if repo_path in SRC_TO_SLUG:
                return SRC_TO_SLUG[repo_path], False
            if f"{repo_path}/README.md" in SRC_TO_SLUG:
                return SRC_TO_SLUG[f"{repo_path}/README.md"], False
            if repo_path in RAW_TO_DEST:
                return RAW_TO_DEST[repo_path], False
        return "index.html", False

    if target.startswith(("http://", "https://")):
        return target, True

    path_part = target.split("#", 1)[0].split("?", 1)[0]
    if not path_part:
        return None, False
    base_dir = posixpath.dirname(current_src_rel)
    norm = posixpath.normpath(posixpath.join(base_dir, path_part)).lstrip("/")
    if norm in SRC_TO_SLUG:
        return SRC_TO_SLUG[norm], False
    if f"{norm}/README.md" in SRC_TO_SLUG:
        return SRC_TO_SLUG[f"{norm}/README.md"], False
    if norm in RAW_TO_DEST:
        return RAW_TO_DEST[norm], False
    return None, False


def render_inline(text: str, current_src_rel: str) -> str:
    """Render inline Markdown (code spans, images, links, strong, em) safely."""
    # Protect inline code spans first
    code_slots: list[str] = []

    def stash_code(m: re.Match[str]) -> str:
        code_slots.append(f"<code>{html.escape(m.group(1))}</code>")
        return f"\x00CODE{len(code_slots) - 1}\x00"

    s = re.sub(r"`([^`]+)`", stash_code, text)

    # Linked badge images: [![alt](img)](href)
    def repl_linked_img(m: re.Match[str]) -> str:
        alt, img_url, href = m.group(1), m.group(2), m.group(3)
        img_name = posixpath.basename(img_url.split("?", 1)[0])
        if img_name in HOSTED_IMAGES:
            src_href, w, h = HOSTED_IMAGES[img_name]
            return (
                f'<figure class="doc-figure">'
                f'<img src="{src_href}?v={SITE_VERSION}" width="{w}" height="{h}" '
                f'alt="{html.escape(alt)}" loading="lazy" decoding="async" />'
                f"<figcaption>{html.escape(alt)}</figcaption></figure>"
            )
        resolved, is_ext = resolve_repo_target(href, current_src_rel)
        if resolved:
            attrs = ' target="_blank" rel="noopener noreferrer"' if is_ext else ""
            return f'<a href="{html.escape(resolved)}"{attrs}>{html.escape(alt)}</a>'
        return f'<span class="doc-repo-ref">{html.escape(alt)}</span>'

    s = re.sub(r"\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^)]+)\)", repl_linked_img, s)

    # Standalone images: ![alt](img)
    def repl_img(m: re.Match[str]) -> str:
        alt, img_url = m.group(1), m.group(2)
        img_name = posixpath.basename(img_url.split("?", 1)[0])
        if img_name in HOSTED_IMAGES:
            src_href, w, h = HOSTED_IMAGES[img_name]
            return (
                f'<figure class="doc-figure">'
                f'<img src="{src_href}?v={SITE_VERSION}" width="{w}" height="{h}" '
                f'alt="{html.escape(alt)}" loading="lazy" decoding="async" />'
                f"<figcaption>{html.escape(alt)}</figcaption></figure>"
            )
        return f'<span class="doc-repo-ref">[Figure: {html.escape(alt or img_name)}]</span>'

    s = re.sub(r"!\[([^\]]*)\]\(([^)]+)\)", repl_img, s)

    # Links: [label](href)
    link_slots: list[str] = []

    def repl_link(m: re.Match[str]) -> str:
        label_raw, href = m.group(1), m.group(2)
        # Render emphasis/code inside label
        label_html = format_emphasis(html.escape(label_raw))
        resolved, is_ext = resolve_repo_target(href, current_src_rel)
        if resolved:
            attrs = ' target="_blank" rel="noopener noreferrer"' if is_ext else ""
            suffix = " ↗" if is_ext else ""
            out = f'<a href="{html.escape(resolved)}"{attrs}>{label_html}{suffix}</a>'
        else:
            out = f'<span class="doc-repo-ref">{label_html}</span>'
        link_slots.append(out)
        return f"\x00LINK{len(link_slots) - 1}\x00"

    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", repl_link, s)

    # Escape remaining HTML (while preserving <br> line breaks in tables)
    s = re.sub(r"<br\s*/?>", "\x00BR\x00", s, flags=re.IGNORECASE)
    # Strip raw HTML tags like <div align="center"> if any appear inline
    s = re.sub(r"</?(?:div|span|center|p|sup|sub)[^>]*>", "", s, flags=re.IGNORECASE)
    s = html.escape(s)
    s = format_emphasis(s)
    s = s.replace("\x00BR\x00", "<br />")

    # Restore links and code spans
    for i, val in enumerate(link_slots):
        s = s.replace(f"\x00LINK{i}\x00", val)
    for i, val in enumerate(code_slots):
        s = s.replace(f"\x00CODE{i}\x00", val)
    return s


def format_emphasis(escaped: str) -> str:
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", escaped)
    s = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", s)
    return s


def is_table_sep(line: str) -> bool:
    stripped = line.strip()
    if "|" not in stripped:
        return False
    cells = [c.strip() for c in stripped.strip("|").split("|")]
    return bool(cells) and all(bool(re.match(r"^:?-{2,}:?$", c)) for c in cells)


def split_table_row(line: str) -> list[str]:
    stripped = line.strip()
    if stripped.startswith("|"):
        stripped = stripped[1:]
    if stripped.endswith("|"):
        stripped = stripped[:-1]
    return [c.strip() for c in stripped.split("|")]


def markdown_to_html(md_text: str, current_src_rel: str, skip_first_h1: bool = True) -> str:
    lines = md_text.splitlines()
    out: list[str] = []
    i = 0
    n = len(lines)
    prev_heading = 1  # Page template already renders the sole <h1>
    skipped_h1 = False

    while i < n:
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        # Raw HTML container lines
        if re.match(r"^</?(?:div|center|details|summary)[^>]*>$", stripped, flags=re.IGNORECASE):
            i += 1
            continue

        # Fenced code block
        fence_m = re.match(r"^(`{3,}|~{3,})", stripped)
        if fence_m:
            fence = fence_m.group(1)
            code_lines: list[str] = []
            i += 1
            while i < n and not lines[i].strip().startswith(fence):
                code_lines.append(lines[i])
                i += 1
            i += 1
            out.append(f"<pre><code>{html.escape(chr(10).join(code_lines))}</code></pre>")
            continue

        # Horizontal rule
        if re.match(r"^(?:-{3,}|\*{3,}|_{3,})$", stripped):
            out.append("<hr />")
            i += 1
            continue

        # Headings
        hm = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if hm:
            raw_lvl = len(hm.group(1))
            title_md = hm.group(2).strip()
            if raw_lvl == 1 and skip_first_h1 and not skipped_h1:
                skipped_h1 = True
                i += 1
                continue
            lvl = max(2, min(6, raw_lvl))
            if lvl > prev_heading + 1:
                lvl = prev_heading + 1
            prev_heading = lvl
            out.append(f"<h{lvl}>{render_inline(title_md, current_src_rel)}</h{lvl}>")
            i += 1
            continue

        # Blockquote
        if stripped.startswith(">"):
            bq_lines: list[str] = []
            while i < n and lines[i].strip().startswith(">"):
                bq_lines.append(re.sub(r"^>\s?", "", lines[i].strip()))
                i += 1
            inner = "<br />".join(render_inline(x, current_src_rel) for x in bq_lines if x.strip())
            out.append(f"<blockquote><p>{inner}</p></blockquote>")
            continue

        # GFM Table
        if "|" in stripped and i + 1 < n and is_table_sep(lines[i + 1]):
            headers = split_table_row(lines[i])
            i += 2
            rows: list[list[str]] = []
            while i < n and "|" in lines[i].strip() and lines[i].strip():
                rows.append(split_table_row(lines[i]))
                i += 1
            thead = "".join(f'<th scope="col">{render_inline(h, current_src_rel)}</th>' for h in headers)
            tbody_rows = []
            for r in rows:
                padded = r + [""] * max(0, len(headers) - len(r))
                tds = "".join(f"<td>{render_inline(c, current_src_rel)}</td>" for c in padded[: len(headers)])
                tbody_rows.append(f"<tr>{tds}</tr>")
            out.append(
                f'<div class="doc-table-wrap"><table class="doc-table">'
                f"<thead><tr>{thead}</tr></thead>"
                f"<tbody>{''.join(tbody_rows)}</tbody></table></div>"
            )
            continue

        # Unordered list
        if re.match(r"^[-*+]\s+", stripped):
            items: list[str] = []
            while i < n and re.match(r"^\s*[-*+]\s+", lines[i]):
                item_text = re.sub(r"^\s*[-*+]\s+", "", lines[i]).strip()
                item_text = re.sub(r"^\[[ xX]\]\s*", "", item_text)
                i += 1
                while i < n and lines[i].startswith(("  ", "\t")) and not re.match(r"^\s*[-*+]\s+", lines[i]) and lines[i].strip():
                    item_text += " " + lines[i].strip()
                    i += 1
                items.append(f"<li>{render_inline(item_text, current_src_rel)}</li>")
            out.append(f"<ul>{''.join(items)}</ul>")
            continue

        # Ordered list
        if re.match(r"^\d+\.\s+", stripped):
            items = []
            while i < n and re.match(r"^\s*\d+\.\s+", lines[i]):
                item_text = re.sub(r"^\s*\d+\.\s+", "", lines[i]).strip()
                i += 1
                while i < n and lines[i].startswith(("  ", "\t")) and not re.match(r"^\s*\d+\.\s+", lines[i]) and lines[i].strip():
                    item_text += " " + lines[i].strip()
                    i += 1
                items.append(f"<li>{render_inline(item_text, current_src_rel)}</li>")
            out.append(f"<ol>{''.join(items)}</ol>")
            continue

        # Paragraph
        para_lines = [stripped]
        i += 1
        while i < n:
            nxt = lines[i].strip()
            if (
                not nxt
                or nxt.startswith(("#", ">", "```", "~~~"))
                or re.match(r"^[-*+]\s+", nxt)
                or re.match(r"^\d+\.\s+", nxt)
                or re.match(r"^(?:-{3,}|\*{3,}|_{3,})$", nxt)
                or ("|" in nxt and i + 1 < n and is_table_sep(lines[i + 1]))
            ):
                break
            para_lines.append(nxt)
            i += 1
        para_html = render_inline(" ".join(para_lines), current_src_rel)
        if para_html.startswith("<figure ") and para_html.endswith("</figure>"):
            out.append(para_html)
        else:
            out.append(f"<p>{para_html}</p>")

    return "\n".join(out)


def csv_to_html(csv_path: Path, raw_href: str) -> str:
    with csv_path.open(newline="", encoding="utf-8") as fh:
        rows = list(csv.reader(fh))
    if not rows:
        return "<p>Empty CSV.</p>"
    headers = rows[0]
    body_rows = rows[1:]
    thead = "".join(f'<th scope="col">{html.escape(h)}</th>' for h in headers)
    trs = []
    for r in body_rows:
        padded = r + [""] * max(0, len(headers) - len(r))
        tds = "".join(f"<td>{html.escape(c)}</td>" for c in padded[: len(headers)])
        trs.append(f"<tr>{tds}</tr>")
    return (
        f'<div class="doc-note-banner">'
        f"<strong>{len(body_rows)} line items</strong> mirrored verbatim from "
        f"<code>{html.escape(str(csv_path.relative_to(SRC_ROOT)))}</code> (v{SITE_VERSION}). "
        f'<a href="{html.escape(raw_href)}" download>Download raw CSV →</a></div>'
        f'<div class="doc-table-wrap"><table class="doc-table">'
        f"<thead><tr>{thead}</tr></thead>"
        f"<tbody>{''.join(trs)}</tbody></table></div>"
    )


def build_sidebar(active_file: str) -> str:
    groups: list[tuple[str, list[tuple[str, str]]]] = [
        (
            "Overview & Releases",
            [
                ("index.html", "Engineering Archive Hub"),
                ("release-v0.9.3.html", "v0.9.3 Release & Evidence"),
            ],
        )
    ]
    by_group: dict[str, list[tuple[str, str]]] = {}
    for slug, _, grp, label, *_ in DOC_SPECS:
        by_group.setdefault(grp, []).append((f"{slug}.html", label))
    for grp, items in by_group.items():
        groups.append((grp, items))

    parts = ['<aside class="doc-sidebar" aria-label="Documentation navigation">']
    for grp_title, items in groups:
        parts.append('<div class="doc-nav-group">')
        parts.append(f'<div class="doc-nav-heading">{html.escape(grp_title)}</div>')
        parts.append('<ul class="doc-nav-list">')
        for href, label in items:
            cur = ' aria-current="page"' if href == active_file else ""
            parts.append(f'<li><a href="{href}"{cur}>{html.escape(label)}</a></li>')
        parts.append("</ul></div>")
    parts.append("</aside>")
    return "\n".join(parts)


def render_page(
    *,
    filename: str,
    title: str,
    description: str,
    source_label: str,
    body_html: str,
    raw_download: str | None = None,
) -> str:
    canonical = f"https://www.alphasort.com/docs/{'' if filename == 'index.html' else filename}"
    actions = ['<a href="index.html">Archive Index</a>', '<a href="../index.html">← Storefront</a>']
    if raw_download:
        actions.insert(0, f'<a href="{html.escape(raw_download)}" download>Download CSV</a>')

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html.escape(title)} — ZEMIZDAT Docs</title>
  <meta name="description" content="{html.escape(description)}" />
  <meta name="referrer" content="no-referrer" />
  <meta name="theme-color" content="#090a0d" />
  <link rel="canonical" href="{canonical}" />
  <link rel="icon" type="image/svg+xml" href="../assets/img/favicon.svg" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self'; style-src 'self'; script-src 'none'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';" />
  <link rel="stylesheet" href="../css/fonts.css?v={SITE_VERSION}" />
  <link rel="stylesheet" href="../css/styles.css?v={SITE_VERSION}-1" />
  <link rel="stylesheet" href="../css/docs.css?v={SITE_VERSION}" />
</head>
<body>
  <a class="skip-link" href="#doc-content">Skip to documentation</a>
  <div class="top-banner">
    <strong>PRE-EVT OPEN HARDWARE ARCHIVE (v{SITE_VERSION})</strong> — Self-hosted engineering mirror at <strong>www.alphasort.com</strong>. Zero trackers, zero third-party requests; silicon verification precedes manufacturing.
    <a href="../index.html">Back to Storefront →</a>
  </div>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="../index.html">
        <span class="brand-mark" aria-hidden="true"><span class="brand-dot"></span></span>
        <span>ZEMIZDAT</span>
        <span class="brand-sub">DOCS MIRROR</span>
      </a>
      <nav class="nav-links" aria-label="Documentation shortcuts">
        <a href="index.html">Archive Hub</a>
        <a href="release-v0.9.3.html">v{SITE_VERSION} Release</a>
        <a href="zb2-design.html">ZB-2</a>
        <a href="zb-es4.html">ZB-ES-4</a>
        <a href="zb2-bom.html">BOMs</a>
        <a href="../index.html#shop">Store</a>
      </nav>
    </div>
  </header>

  <main id="doc-content" class="container">
    <div class="doc-shell">
      {build_sidebar(filename)}
      <article class="doc-article">
        <div class="doc-meta-bar">
          <span>MIRRORED SPEC // {html.escape(source_label)} · v{SITE_VERSION}</span>
          <div class="doc-meta-actions">{' · '.join(actions)}</div>
        </div>
        <h1>{html.escape(title)}</h1>
        {body_html}
      </article>
    </div>
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-bottom">
        <span>© 2026 ZEMIZDAT / WWW.ALPHASORT.COM · HARDWARE CERN-OHL-P-2.0 · FIRMWARE APACHE-2.0 · DOCS CC-BY-4.0</span>
        <span>SPEC v{SITE_VERSION} · ZERO COOKIES · SELF-HOSTED MIRROR</span>
      </div>
    </div>
  </footer>
</body>
</html>
"""


def build_hub_body() -> str:
    sections: dict[str, list[tuple[str, str, str]]] = {}
    for slug, _, grp, _, title, desc in DOC_SPECS:
        sections.setdefault(grp, []).append((f"{slug}.html", title, desc))

    parts = [
        '<div class="doc-note-banner">'
        f"<strong>Self-Hosted Engineering Archive (v{SITE_VERSION}, Pre-EVT):</strong> "
        "The upstream source repository is currently private during pre-EVT bring-up, so all key "
        "ZEMIZDAT ZB-2 and ZB-ES-4 hardware architectures, enclosure specs, BOM/AVLs, cost models, "
        "compliance plans, characterization plans, protocol storage invariants, Arduino docs, and "
        "open licenses are mirrored directly here on <strong>www.alphasort.com</strong> with zero "
        "trackers or third-party requests.</div>",
        "<h2>Release &amp; Verification Status</h2>",
        '<div class="doc-hub-grid">'
        '<a class="doc-hub-card" href="release-v0.9.3.html">'
        '<span class="kicker">RELEASE SUMMARY</span>'
        f"<h3>v{SITE_VERSION} Release Notes &amp; Executed Evidence</h3>"
        "<p>Complete changelog, CI-verified test counts, C99/Python fuzzing evidence, and pre-EVT Gate 0 status.</p>"
        "</a>"
        '<a class="doc-hub-card" href="files/zb2-master-bom-avl.csv" download>'
        '<span class="kicker">RAW CSV DOWNLOAD</span>'
        "<h3>ZB-2 Master BOM &amp; AVL (CSV)</h3>"
        "<p>Direct download of all 71 L1 PCBA + 14 L2 box-build lines with primary MPNs and approved alternates.</p>"
        "</a>"
        '<a class="doc-hub-card" href="files/zb-es4-master-bom-avl.csv" download>'
        '<span class="kicker">RAW CSV DOWNLOAD</span>'
        "<h3>ZB-ES-4 Master BOM &amp; AVL (CSV)</h3>"
        "<p>Direct download of all 115 L1 PCBA designators + L2 mechanical/packaging items.</p>"
        "</a>"
        "</div>",
    ]
    for grp, cards in sections.items():
        parts.append(f"<h2>{html.escape(grp)}</h2>")
        parts.append('<div class="doc-hub-grid">')
        for href, title, desc in cards:
            parts.append(
                f'<a class="doc-hub-card" href="{href}">'
                f'<span class="kicker">{html.escape(grp)}</span>'
                f"<h3>{html.escape(title)}</h3>"
                f"<p>{html.escape(desc)}</p></a>"
            )
        parts.append("</div>")

    parts.append("<h2>Full License Texts</h2>")
    parts.append(
        '<ul>'
        '<li><a href="files/CERN-OHL-P-2.0.txt">CERN-OHL-P-2.0.txt</a> — Hardware, schematics, PCB &amp; OpenSCAD enclosures</li>'
        '<li><a href="files/Apache-2.0.txt">Apache-2.0.txt</a> — Firmware, reference code, simulation &amp; CLI tooling</li>'
        '<li><a href="files/CC-BY-4.0.txt">CC-BY-4.0.txt</a> — Documentation &amp; specifications</li>'
        "</ul>"
    )
    return "\n".join(parts)


def build_release_body() -> str:
    state = json.loads((SRC_ROOT / "STATE.json").read_text(encoding="utf-8"))
    changelog_md = (SRC_ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    # Include [Unreleased] through [0.9.0] for concise high-signal release archive
    cut = changelog_md.find("## [0.8.2]")
    trimmed = changelog_md[:cut].strip() if cut > 0 else changelog_md

    ev = state.get("executed_evidence", {})
    rows = "".join(
        f"<tr><th scope=\"row\">{html.escape(k.replace('_', ' '))}</th><td>{html.escape(str(v))}</td></tr>"
        for k, v in ev.items()
    )
    intro = (
        '<div class="doc-note-banner">'
        f"<strong>Maturity ({html.escape(state.get('version', SITE_VERSION))}):</strong> "
        f"{html.escape(state.get('project_maturity', 'pre-EVT'))}. "
        f"<strong>Next Hardware Gate:</strong> {html.escape(state.get('next_action', 'Gate 0'))}."
        "</div>"
        "<h2>Executed Host &amp; Simulation Evidence</h2>"
        f'<div class="doc-table-wrap"><table class="doc-table"><tbody>{rows}</tbody></table></div>'
        "<h2>Changelog (Unreleased &amp; v0.9.x)</h2>"
    )
    return intro + markdown_to_html(trimmed, "CHANGELOG.md", skip_first_h1=True)


def write_sitemap(doc_files: list[str]) -> None:
    urls = [
        (
            "https://www.alphasort.com/",
            "1.0",
        ),
        (
            "https://www.alphasort.com/docs/",
            "0.9",
        ),
    ]
    for fn in sorted(doc_files):
        if fn == "index.html":
            continue
        urls.append((f"https://www.alphasort.com/docs/{fn}", "0.7"))

    entries = []
    for loc, prio in urls:
        entries.append(
            f"  <url>\n"
            f"    <loc>{loc}</loc>\n"
            f"    <lastmod>{TODAY}</lastmod>\n"
            f"    <priority>{prio}</priority>\n"
            f"  </url>"
        )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>\n"
    )
    (SITE_ROOT / "sitemap.xml").write_text(xml, encoding="utf-8")


def main() -> int:
    if not SRC_ROOT.is_dir():
        print(f"ERROR: sibling src repo not found at {SRC_ROOT}", file=sys.stderr)
        return 1

    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    FILES_DIR.mkdir(parents=True, exist_ok=True)

    # Copy raw downloadable CSVs and license texts
    for src_rel, dest_name in RAW_FILES:
        shutil.copyfile(SRC_ROOT / src_rel, FILES_DIR / dest_name)

    generated: list[str] = []

    # 1. Engineering Archive Hub
    hub_html = render_page(
        filename="index.html",
        title=f"ZEMIZDAT Engineering Archive & Spec Mirror (v{SITE_VERSION})",
        description="Self-hosted ZEMIZDAT ZB-2 and ZB-ES-4 hardware architecture, enclosure specs, BOM/AVLs, cost models, compliance plans, and licenses.",
        source_label="ARCHIVE INDEX",
        body_html=build_hub_body(),
    )
    (DOCS_DIR / "index.html").write_text(hub_html, encoding="utf-8")
    generated.append("index.html")

    # 2. Release v0.9.3 Summary
    rel_html = render_page(
        filename="release-v0.9.3.html",
        title=f"ZEMIZDAT v{SITE_VERSION} Release Notes & Verification Evidence",
        description="ZEMIZDAT v0.9.3 pre-EVT changelog, CI-verified host/fuzz/simulation evidence, and hardware gate status.",
        source_label="CHANGELOG.md + STATE.json",
        body_html=build_release_body(),
    )
    (DOCS_DIR / "release-v0.9.3.html").write_text(rel_html, encoding="utf-8")
    generated.append("release-v0.9.3.html")

    # 3. Individual mirrored docs and CSV BOMs
    for slug, src_rel, _grp, _label, title, desc in DOC_SPECS:
        src_path = SRC_ROOT / src_rel
        filename = f"{slug}.html"
        raw_dl = RAW_TO_DEST.get(src_rel)
        if src_rel.endswith(".csv"):
            body = csv_to_html(src_path, raw_dl or "")
        else:
            body = markdown_to_html(src_path.read_text(encoding="utf-8"), src_rel, skip_first_h1=True)
        page = render_page(
            filename=filename,
            title=title,
            description=desc,
            source_label=src_rel,
            body_html=body,
            raw_download=raw_dl,
        )
        (DOCS_DIR / filename).write_text(page, encoding="utf-8")
        generated.append(filename)

    write_sitemap(generated)
    print(f"Mirrored {len(generated)} HTML doc pages and {len(RAW_FILES)} raw files into {DOCS_DIR.relative_to(SITE_ROOT)}/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
