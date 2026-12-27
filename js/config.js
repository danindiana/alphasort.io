/* alphasort Stealth Briefing Intake, NDA Vault & Live Technical Advisor Configuration
 * Leave formEndpoint empty for zero-backend mailto + clipboard briefing flow.
 * Leave ndaAuthEndpoint empty for zero-backend AES-256-GCM static cryptographic vaults.
 * Set liveAgentEndpoint to your HTTPS NDA-verified advisor origin (e.g. https://agent.alphasort.com)
 * and pass --agent-origin to generate_vertical_pages.py to allow it in CSP connect-src.
 * When liveAgentEndpoint is empty or offline, unlocked NDA sessions gracefully use Local Vault Q&A.
 */
window.ALPHASORT_CONFIG = Object.freeze({
  contactEmail: "hello@alphasort.com",
  foundersEmail: "founders@alphasort.com",
  formEndpoint: "",
  ndaAuthEndpoint: "",
  liveAgentEndpoint: "https://agent.alphasort.com"
});
