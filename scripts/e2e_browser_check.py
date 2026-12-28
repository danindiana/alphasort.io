#!/usr/bin/env python3
"""Headless Chromium E2E verification for alphasort static site & NDA WebAssembly portals.

Runs in GitHub Actions (Playwright + Chromium) against a local loopback server
(127.0.0.1 is a W3C Secure Context so Web Crypto and WebAssembly execute live).
"""
from __future__ import annotations

import functools
import http.server
import os
import socketserver
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        return


def start_static_server() -> tuple[socketserver.TCPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def canvas_has_pixels(page, selector: str) -> bool:
    return bool(
        page.evaluate(
            """(sel) => {
                const c = document.querySelector(sel);
                if (!c || c.width < 10 || c.height < 10) return false;
                const ctx = c.getContext('2d');
                if (!ctx) return false;
                const d = ctx.getImageData(0, 0, c.width, c.height).data;
                let nonZero = 0;
                for (let i = 3; i < d.length; i += 16) {
                    if (d[i] > 0) nonZero += 1;
                    if (nonZero > 40) return true;
                }
                return false;
            }""",
            selector,
        )
    )


def run_e2e() -> int:
    httpd, port = start_static_server()
    base = f"http://127.0.0.1:{port}"
    errors: list[str] = []
    test_token = os.environ.get("E2E_NDA_TEST_TOKEN", "").strip()

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 840})
            page = context.new_page()

            console_errs: list[str] = []
            page_errs: list[str] = []
            failed_reqs: list[str] = []
            third_party_reqs: list[str] = []

            page.on(
                "request",
                lambda req: third_party_reqs.append(req.url)
                if not req.url.startswith((f"{base}/", "https://agent.alphasort.com/", "blob:", "data:"))
                else None,
            )
            page.on(
                "console",
                lambda msg: console_errs.append(f"[{msg.type}] {msg.text}")
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: page_errs.append(str(err)))
            page.on(
                "response",
                lambda res: failed_reqs.append(f"HTTP {res.status} {res.url}")
                if res.status >= 400 and not res.url.endswith("/favicon.ico")
                else None,
            )

            def assert_clean(label: str) -> None:
                if console_errs:
                    errors.append(f"{label}: console errors: {console_errs}")
                    console_errs.clear()
                if page_errs:
                    errors.append(f"{label}: page errors: {page_errs}")
                    page_errs.clear()
                if failed_reqs:
                    errors.append(f"{label}: failed requests: {failed_reqs}")
                    failed_reqs.clear()
                if third_party_reqs:
                    errors.append(f"{label}: third-party requests forbidden: {third_party_reqs}")
                    third_party_reqs.clear()

            # 1. Landing page: WASM field + synthetic sandbox, theme toggle, product families, calculator
            page.goto(f"{base}/", wait_until="networkidle")
            page.wait_for_timeout(450)
            if not canvas_has_pixels(page, "#bgCanvas"):
                errors.append("landing: #bgCanvas rendered blank")
            if not canvas_has_pixels(page, "#sandboxCanvas"):
                errors.append("landing: #sandboxCanvas rendered blank")

            page.click('button[data-sb-workload="1"]')
            page.click("#sbInjectBtn")
            page.wait_for_timeout(200)
            if page.locator("#sbKpiBound").inner_text().strip() != "0":
                errors.append("landing: synthetic sandbox bounded race count should stay 0")

            page.click("#themeToggleBtn")
            if page.get_attribute("html", "data-theme") != "light":
                errors.append("landing: theme toggle failed to switch to light mode")
            page.click("#themeToggleBtn")
            if page.get_attribute("html", "data-theme") != "dark":
                errors.append("landing: theme toggle failed to switch back to dark mode")

            page.click("#fxToggleBtn")
            if page.locator("#fxPanel").is_hidden():
                errors.append("landing: #fxPanel failed to open")
            page.click("#fxCloseBtn")

            page.click('button[data-lens="ciso"]')
            if "Cryptographically auditable" not in page.locator("#lensHeadline").inner_text():
                errors.append("landing: executive role lens failed to switch to CISO view")
            page.click('button[data-lens="cto"]')

            page.click('button[data-family-select="markets"]')
            fam_cnt = page.locator("#verticalCount").inner_text()
            if "2 of 14" not in fam_cnt:
                errors.append(f"landing: unexpected markets family count: {fam_cnt!r}")
            page.click('button[data-family-select="markets"]')

            page.fill("#verticalSearch", "Quantum")
            s_cnt = page.locator("#verticalCount").inner_text()
            if "1 of 14" not in s_cnt:
                errors.append(f"landing: unexpected vertical search count: {s_cnt!r}")
            page.fill("#verticalSearch", "")

            before_mwh = page.locator("#estMwh").inner_text()
            page.click('button[data-est-sites="20"]')
            after_mwh = page.locator("#estMwh").inner_text()
            if after_mwh == before_mwh or "MWh/yr" not in after_mwh:
                errors.append(f"landing: facility outcome estimator failed to update ({before_mwh!r} -> {after_mwh!r})")
            page.click('button[data-est-family="markets"]')
            page.click('button[data-est-sites="5"]')

            page.click('button[data-filter="finance"]')
            cnt_txt = page.locator("#verticalCount").inner_text()
            if "2 of 14" not in cnt_txt:
                errors.append(f"landing: unexpected finance filter count: {cnt_txt!r}")
            page.click('button[data-filter="all"]')
            assert_clean("landing")

            # 1b. Public Verification Center (/verification/)
            page.goto(f"{base}/verification/", wait_until="networkidle")
            page.wait_for_selector(".vc-claim-card", timeout=6000)
            vc_cnt = page.locator(".vc-claim-card").count()
            if vc_cnt < 14:
                errors.append(f"verification: expected 14 claim cards, got {vc_cnt}")
            page.click('button[data-vc-class="MEASURED_BENCH"]')
            bench_cnt = page.locator(".vc-claim-card").count()
            if bench_cnt < 1 or bench_cnt >= vc_cnt:
                errors.append(f"verification: MEASURED_BENCH filter returned unexpected count {bench_cnt}")
            page.click('button[data-vc-class="ALL"]')
            assert_clean("verification")

            # Mobile viewport overflow check on landing + verification
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(150)
            v_overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            if v_overflow > 4:
                errors.append(f"verification mobile (390px): horizontal overflow of {v_overflow}px")
            page.goto(f"{base}/", wait_until="networkidle")
            page.wait_for_timeout(150)
            overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            if overflow > 4:
                errors.append(f"landing mobile (390px): horizontal overflow of {overflow}px")
            page.set_viewport_size({"width": 1280, "height": 840})

            # 2. Executive Data Room locked gate + invalid token rejection
            page.goto(f"{base}/verticals/", wait_until="networkidle")
            page.fill("#ndaTokenInput", "AS-NDA-0000-0000-0000-0000-0000-0000")
            page.click("#ndaUnlockBtn")
            page.wait_for_selector("#ndaGateStatus.is-error", timeout=8000)
            if not page.locator("#ndaWorkbench").is_hidden():
                errors.append("portfolio: workbench became visible on bogus token!")
            assert_clean("portfolio-locked")

            # 2b. Dedicated NDA Showcase & Documentation Vaults (/protocol/, /gateway/, /harness/, /mcp-docs/) locked gate + invalid token rejection
            for sc_slug in ("protocol", "gateway", "harness", "mcp-docs"):
                page.goto(f"{base}/{sc_slug}/", wait_until="networkidle")
                page.fill("#ndaTokenInput", "AS-NDA-0000-0000-0000-0000-0000-0000")
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaGateStatus.is-error", timeout=8000)
                if not page.locator("#ndaWorkbench").is_hidden():
                    errors.append(f"{sc_slug}: workbench became visible on bogus token!")
                assert_clean(f"{sc_slug}-locked")

            # 2c. Encrypted Knowledge Wiki (/wiki/) locked gate + invalid token rejection
            page.goto(f"{base}/wiki/", wait_until="networkidle")
            page.fill("#ndaTokenInput", "AS-NDA-0000-0000-0000-0000-0000-0000")
            page.click("#ndaUnlockBtn")
            page.wait_for_selector("#ndaGateStatus:not([hidden])", timeout=8000)
            if not page.locator("#wikiWorkspace").is_hidden():
                errors.append("wiki: workspace became visible on bogus token!")
            assert_clean("wiki-locked")

            # 3. Representative NDA vertical pages: pre-NDA overview visible + locked gate + invalid token rejection
            for slug in ("zeroghost", "vetowall", "neuropulse", "slicecancel", "causalfabric", "agentguard", "tensorlink", "quantumwire"):
                page.goto(f"{base}/verticals/{slug}/", wait_until="networkidle")
                if not page.locator(".pre-nda-overview").is_visible():
                    errors.append(f"{slug}: pre-NDA public technical overview not visible")
                page.fill("#ndaTokenInput", "AS-NDA-0000-0000-0000-0000-0000-0000")
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaGateStatus.is-error", timeout=8000)
                if not page.locator("#ndaWorkbench").is_hidden():
                    errors.append(f"{slug}: workbench became visible on bogus token!")
                assert_clean(f"vertical-locked-{slug}")

            # 3b. Representative NDA vertical product pages: locked gate + invalid token rejection
            for slug in ("vetowall", "zeroghost", "quantumwire"):
                page.goto(f"{base}/verticals/{slug}/products/", wait_until="networkidle")
                if not page.locator(".pre-nda-overview").is_visible():
                    errors.append(f"{slug}-products: pre-NDA commercial scope not visible")
                page.fill("#ndaTokenInput", "AS-NDA-0000-0000-0000-0000-0000-0000")
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaGateStatus.is-error", timeout=8000)
                if not page.locator("#ndaWorkbench").is_hidden():
                    errors.append(f"{slug}-products: workbench became visible on bogus token!")
                assert_clean(f"vertical-products-locked-{slug}")

            # 4. Optional full authenticated Web Crypto + WASM unlock check (when env token provided)
            if test_token:
                page.goto(f"{base}/verticals/", wait_until="networkidle")
                page.fill("#ndaTokenInput", test_token)
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaWorkbench:not([hidden])", timeout=15000)
                page.wait_for_timeout(350)
                if not canvas_has_pixels(page, "#portCanvas"):
                    errors.append("portfolio-unlocked: #portCanvas rendered blank")
                page.click("#portUpsideBtn")
                page.click("#portSeriesABtn")
                page.click("#lockSessionBtn")
                if not page.locator("#ndaWorkbench").is_hidden():
                    errors.append("portfolio-unlocked: lock button did not hide workbench")
                assert_clean("portfolio-unlocked")

                page.goto(f"{base}/verticals/zeroghost/", wait_until="networkidle")
                page.fill("#ndaTokenInput", test_token)
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaWorkbench:not([hidden])", timeout=15000)
                page.wait_for_timeout(600)
                for cid in ("#labCanvas", "#simCanvas", "#silCanvas", "#tpCanvas", "#szCanvas"):
                    if not canvas_has_pixels(page, cid):
                        errors.append(f"zeroghost-unlocked: canvas {cid} rendered blank")
                page.click("#lockSessionBtn")
                assert_clean("zeroghost-unlocked")

                # 4b. Product Stack page unlock, 11-tier cards, category filter, canvas chart, configurator
                page.goto(f"{base}/verticals/vetowall/products/", wait_until="networkidle")
                page.fill("#ndaTokenInput", test_token)
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaWorkbench:not([hidden])", timeout=15000)
                page.wait_for_timeout(350)
                if not canvas_has_pixels(page, "#prodTpCanvas"):
                    errors.append("vetowall-products-unlocked: #prodTpCanvas rendered blank")
                if page.locator("#prodCardsGrid .prod-card").count() != 11:
                    errors.append(f"vetowall-products-unlocked: expected 11 product cards, got {page.locator('#prodCardsGrid .prod-card').count()}")
                if page.locator("#prodMatrixBody tr").count() != 11:
                    errors.append("vetowall-products-unlocked: expected 11 comparison matrix rows")
                page.click('button[data-prod-cat="single_card"]')
                if page.locator("#prodCardsGrid .prod-card").count() != 4:
                    errors.append("vetowall-products-unlocked: single_card filter expected 4 cards")
                page.click('button[data-prod-cat="all"]')
                before_total = page.locator("#cfgKpiTotal").inner_text()
                page.select_option("#cfgTierSelect", "tt_galaxy_bh")
                after_total = page.locator("#cfgKpiTotal").inner_text()
                if after_total == before_total or "$" not in after_total:
                    errors.append(f"vetowall-products-unlocked: configurator failed to update ({before_total!r} -> {after_total!r})")
                page.set_viewport_size({"width": 390, "height": 844})
                page.wait_for_timeout(150)
                p_overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                if p_overflow > 4:
                    errors.append(f"vetowall-products mobile (390px): horizontal overflow of {p_overflow}px")
                page.set_viewport_size({"width": 1280, "height": 840})
                page.click("#lockSessionBtn")
                if not page.locator("#ndaWorkbench").is_hidden():
                    errors.append("vetowall-products-unlocked: lock button did not hide workbench")
                assert_clean("vetowall-products-unlocked")

                page.goto(f"{base}/protocol/", wait_until="networkidle")
                page.fill("#ndaTokenInput", test_token)
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaWorkbench:not([hidden])", timeout=15000)
                page.wait_for_timeout(450)
                if not canvas_has_pixels(page, "#protoCanvas"):
                    errors.append("protocol-unlocked: #protoCanvas rendered blank")
                page.click("#hRunAllBtn")
                page.click("#hTamperBtn")
                page.click("#hVerifyChainBtn")
                page.click("#tabVisuals")
                page.click("#lockSessionBtn")
                if not page.locator("#ndaWorkbench").is_hidden():
                    errors.append("protocol-unlocked: lock button did not hide workbench")
                assert_clean("protocol-unlocked")

                page.goto(f"{base}/mcp-docs/", wait_until="networkidle")
                page.fill("#ndaTokenInput", test_token)
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#ndaWorkbench:not([hidden])", timeout=15000)
                page.wait_for_timeout(350)
                if page.locator("#docTopTabs .doc-top-tab").count() != 7:
                    errors.append("mcp-docs-unlocked: expected 7 top documentation tabs")
                page.click('button[data-doc-tab="spec"]')
                page.wait_for_selector(".bm-cell", timeout=4000)
                page.locator(".bm-cell").nth(2).click()
                page.click('button[data-doc-tab="verticals"]')
                page.wait_for_selector(".doc-filter-input", timeout=4000)
                page.fill(".doc-filter-input", "ZeroGhost")
                if "Showing 1 of 20" not in page.locator(".doc-filter-count").inner_text():
                    errors.append("mcp-docs-unlocked: vertical filter_table search failed")
                page.fill(".doc-filter-input", "")
                page.click('button[data-doc-tab="deploy"]')
                page.locator(".doc-nav-btn", has_text="IP Fortress").click()
                page.wait_for_selector(".doc-filter-input", timeout=4000)
                page.fill(".doc-filter-input", "AS-PAT-033")
                if "Showing 1 of 37" not in page.locator(".doc-filter-count").inner_text():
                    errors.append("mcp-docs-unlocked: patent filter_table search failed")
                page.click("#docSearchTrigger")
                page.fill("#docSearchInput", "FIPS")
                page.wait_for_selector(".doc-search-item", timeout=4000)
                page.locator(".doc-search-item").first.click()
                page.click('button[data-doc-tab="docs"]')
                page.locator(".doc-nav-btn", has_text="Quickstart").click()
                page.wait_for_selector(".doc-preset-btn", timeout=4000)
                page.locator(".doc-preset-btn").nth(2).click()
                page.set_viewport_size({"width": 390, "height": 844})
                page.wait_for_timeout(150)
                d_overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                if d_overflow > 4:
                    errors.append(f"mcp-docs mobile (390px): horizontal overflow of {d_overflow}px")
                page.set_viewport_size({"width": 1280, "height": 840})
                page.click("#lockSessionBtn")
                if not page.locator("#ndaWorkbench").is_hidden():
                    errors.append("mcp-docs-unlocked: lock button did not hide workbench")
                assert_clean("mcp-docs-unlocked")

                # 4c. Encrypted Knowledge Wiki (/wiki/) full unlock, graph pathfinder, search & Lock-Vault DOM purge
                page.goto(f"{base}/wiki/", wait_until="networkidle")
                page.fill("#ndaTokenInput", test_token)
                page.click("#ndaUnlockBtn")
                page.wait_for_selector("#wikiWorkspace:not([hidden])", timeout=15000)
                page.wait_for_timeout(350)
                if not canvas_has_pixels(page, "#wikiMiniGraphCanvas"):
                    errors.append("wiki-unlocked: #wikiMiniGraphCanvas rendered blank")
                if page.locator("#wikiNavList .wiki-nav-item").count() < 100:
                    errors.append(f"wiki-unlocked: expected >=100 wiki articles, got {page.locator('#wikiNavList .wiki-nav-item').count()}")
                page.click("#wikiCopyLinkBtn")
                page.click("#modeGraphBtn")
                page.wait_for_timeout(300)
                if not canvas_has_pixels(page, "#wikiFullGraphCanvas"):
                    errors.append("wiki-unlocked: #wikiFullGraphCanvas rendered blank")
                page.select_option("#wikiPathFrom", "mouraud-2006-damned")
                page.select_option("#wikiPathTo", "as-pat-033")
                page.click("#wikiPathTraceBtn")
                page.wait_for_timeout(200)
                if page.locator("#wikiPathResult .wiki-path-hop").count() < 2:
                    errors.append("wiki-unlocked: shortest-path BFS trace did not render path hops")
                page.click("#wikiPathClearBtn")
                page.click("#modeIndexBtn")
                if page.locator("#wikiIndexGroups .wiki-index-card").count() < 100:
                    errors.append("wiki-unlocked: A-Z index rendered fewer than 100 articles")
                page.click("#wikiSearchTrigger")
                page.fill("#wikiSearchInput", "102.23")
                page.wait_for_selector(".wiki-search-hit", timeout=4000)
                page.locator(".wiki-search-hit").first.click()
                page.wait_for_timeout(150)
                page.locator("#wikiSessionInline button", has_text="Lock Vault").click()
                if not page.locator("#wikiWorkspace").is_hidden():
                    errors.append("wiki-unlocked: Lock Vault did not hide workspace")
                if page.locator("#wikiArticleBody").inner_text().strip() != "":
                    errors.append("wiki-unlocked: Lock Vault did not purge #wikiArticleBody DOM")
                assert_clean("wiki-unlocked")

            browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    if errors:
        print(f"BROWSER E2E FAILED ({len(errors)} error(s)):", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1

    mode = "full authenticated WASM + locked gate" if test_token else "public WASM + locked NDA gates"
    print(f"BROWSER E2E OK ({mode}): 0 console errors, 0 page errors, 0 CSP/network failures, responsive mobile verified.")
    return 0


if __name__ == "__main__":
    raise SystemExit(run_e2e())
