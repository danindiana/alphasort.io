/* alphasort Stealth Briefing Intake & NDA Vault Configuration
 * Leave formEndpoint empty for zero-backend mailto + clipboard briefing flow.
 * Leave ndaAuthEndpoint empty for zero-backend AES-256-GCM static cryptographic vaults.
 * To enable a live HTTPS NDA token broker / revocation API (e.g. Cloudflare Worker),
 * set ndaAuthEndpoint to your HTTPS endpoint and add its origin to CSP connect-src.
 */
window.ALPHASORT_CONFIG = Object.freeze({
  contactEmail: "hello@alphasort.com",
  foundersEmail: "founders@alphasort.com",
  formEndpoint: "",
  ndaAuthEndpoint: ""
});
