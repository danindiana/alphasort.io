/* alphasort Stealth Briefing Intake Configuration
 * Leave formEndpoint empty for zero-backend mailto + clipboard briefing flow.
 * To enable direct POST submissions (e.g. Formspree or Cloudflare Worker),
 * set formEndpoint to your HTTPS endpoint and add its origin to CSP connect-src in index.html.
 */
window.ALPHASORT_CONFIG = Object.freeze({
  contactEmail: "hello@alphasort.com",
  foundersEmail: "founders@alphasort.com",
  formEndpoint: ""
});
