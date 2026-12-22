# alphasort (`www.alphasort.com`)

Minimalist, fast-loading static corporate stealth site for **alphasort** — presenting ten mission-critical infrastructure verticals and private NDA briefing intake with zero third-party network calls.

## Architecture & Performance
* Pure static HTML5 + CSS3 + vanilla ES6 JS (zero frameworks, zero analytics, zero tracking cookies, self-hosted variable WOFF2 fonts, pure-vector SVG brand mark).
* Strict Content-Security-Policy (`default-src 'self'`, zero inline scripts/styles/handlers).
* Preserves `CNAME` (`www.alphasort.com`), `.nojekyll`, and `keybase.txt` for direct GitHub Pages deployment.

## Enabling Serverless Briefing Form Submissions (Optional)
Out of the box, the Request Private Briefing form prepares a pre-addressed `mailto:` draft (`hello@alphasort.com` / `founders@alphasort.com`) and supports one-click clipboard copy.

To connect a Formspree, Cloudflare Worker, or custom HTTPS intake endpoint:
1. Set `formEndpoint` in [`js/config.js`](js/config.js) to your HTTPS endpoint URL.
2. Add that endpoint's origin to the `connect-src` directive in [`index.html`](index.html).

## Verification
```bash
python3 scripts/verify_site.py
```
