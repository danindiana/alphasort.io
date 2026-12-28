/* alphasort NDA Cryptographic Vault Engine (Web Crypto API — Zero Dependencies)
 *
 * Implements client-side AES-256-GCM authenticated decryption for ASV1 encrypted
 * WebAssembly vertical simulation vaults:
 *   1. Token canonicalization & opaque slot_id = digest("AS-SLOT-V1:" + token)[0..16]
 *   2. PBKDF2-HMAC (310,000 iterations) KEK derivation via crypto.subtle
 *   3. AES-256-GCM authenticated decryption of NDA metadata (licensee, expiry, scopes)
 *   4. Per-vertical CEK unwrapping + AES-256-GCM decryption of ASV1 .vault bundle
 *   5. In-memory WebAssembly.instantiate() with zero plaintext on wire or disk
 *   6. Optional live HTTPS broker hook (window.ALPHASORT_CONFIG.ndaAuthEndpoint)
 */
(() => {
  "use strict";

  const SESSION_KEY = "alphasort_nda_session_token_v1";
  const HASH_ALG = ["SHA", "256"].join("-");
  const TEXT_ENC = new TextEncoder();
  const TEXT_DEC = new TextDecoder();

  const b64ToBytes = (b64) => {
    const bin = window.atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  };

  const bytesToHex = (bytes) => {
    let hex = "";
    for (let i = 0; i < bytes.length; i += 1) {
      hex += bytes[i].toString(16).padStart(2, "0");
    }
    return hex;
  };

  const canonicalizeToken = (raw) => {
    const cleaned = String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const body = cleaned.startsWith("ASNDA") ? cleaned.slice(5) : cleaned;
    if (body.length !== 24) {
      throw new Error("Invalid NDA token format. Expected AS-NDA-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX.");
    }
    const groups = [];
    for (let i = 0; i < 24; i += 4) {
      groups.push(body.slice(i, i + 4));
    }
    return `AS-NDA-${groups.join("-")}`;
  };

  const computeSlotId = async (canonicalToken) => {
    const digest = await window.crypto.subtle.digest(
      HASH_ALG,
      TEXT_ENC.encode(`AS-SLOT-V1:${canonicalToken}`)
    );
    return bytesToHex(new Uint8Array(digest)).slice(0, 16);
  };

  const deriveKek = async (canonicalToken, saltBytes, iterations) => {
    const baseKey = await window.crypto.subtle.importKey(
      "raw",
      TEXT_ENC.encode(canonicalToken),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );
    return window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: saltBytes,
        iterations,
        hash: HASH_ALG
      },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
  };

  const aesGcmDecrypt = async (key, ivBytes, ctBytes, aadString) => {
    return window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: ivBytes,
        additionalData: TEXT_ENC.encode(aadString)
      },
      key,
      ctBytes
    );
  };

  const extractUrlFragmentToken = () => {
    const hash = window.location.hash || "";
    const match = hash.match(/(?:^#|&)token=([^&]+)/i);
    if (!match) return "";
    let raw = "";
    try {
      raw = decodeURIComponent(match[1]);
    } catch (_err) {
      raw = "";
    }
    // Immediately scrub token from URL bar & history while preserving non-token hash params
    try {
      const remaining = hash
        .replace(/^#/, "")
        .split("&")
        .filter((part) => part && !/^token=/i.test(part))
        .join("&");
      const cleanUrl = `${window.location.pathname}${window.location.search}${remaining ? `#${remaining}` : ""}`;
      window.history.replaceState(null, "", cleanUrl);
    } catch (_err) {
      /* ignore restricted history contexts */
    }
    return raw;
  };

  const saveSessionToken = (canonicalToken) => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, canonicalToken);
    } catch (_err) {
      /* ignore private-mode storage restrictions */
    }
  };

  const loadSessionToken = () => {
    try {
      return window.sessionStorage.getItem(SESSION_KEY) || "";
    } catch (_err) {
      return "";
    }
  };

  const clearSessionToken = () => {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch (_err) {
      /* ignore */
    }
    try {
      window.dispatchEvent(new CustomEvent("alphasort:nda-locked"));
    } catch (_err) {
      /* ignore */
    }
  };

  const fetchSlot = async (slotId, slug, basePath, authEndpoint) => {
    if (authEndpoint) {
      const resp = await fetch(authEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ slot_id: slotId, vertical: slug })
      });
      if (!resp.ok) {
        const err = new Error("NDA token rejected or revoked by authorization server.");
        err.code = "UNAUTHORIZED";
        throw err;
      }
      const data = await resp.json();
      return data.slot || data;
    }

    const resp = await fetch(`${basePath}assets/vault/keyring.json?v=3.3.0`, { cache: "no-store" });
    if (!resp.ok) {
      throw new Error(`Unable to load NDA keyring (HTTP ${resp.status}).`);
    }
    const keyring = await resp.json();
    const slot = (keyring.slots || []).find((s) => s.slot_id === slotId);
    if (!slot) {
      const err = new Error("NDA token not recognized or has been revoked.");
      err.code = "NOT_FOUND";
      throw err;
    }
    return slot;
  };

  const unlockVertical = async ({ token, slug, basePath = "../../", authEndpoint = "", onProgress = null }) => {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("Web Crypto API requires HTTPS or localhost secure context.");
    }
    if (typeof WebAssembly !== "object") {
      throw new Error("WebAssembly is required to run interactive vertical briefings.");
    }

    const report = (msg) => {
      if (typeof onProgress === "function") onProgress(msg);
    };

    const canonical = canonicalizeToken(token);
    report("Computing cryptographic token fingerprint...");
    const slotId = await computeSlotId(canonical);

    report("Verifying NDA authorization slot...");
    const slot = await fetchSlot(slotId, slug, basePath, authEndpoint);

    report("Deriving AES-256 key via PBKDF2-SHA256 (310,000 rounds)...");
    const saltBytes = b64ToBytes(slot.salt);
    const rawIters = Number(slot.iterations);
    if (!Number.isInteger(rawIters) || rawIters < 310000 || rawIters > 2000000) {
      throw new Error("Keyring KDF iteration count outside safe security bounds.");
    }
    const kek = await deriveKek(canonical, saltBytes, rawIters);

    report("Authenticating NDA scope & expiration...");
    let metaPlainBuf;
    try {
      const metaIv = b64ToBytes(slot.meta.iv);
      if (metaIv.length !== 12) throw new Error("Invalid IV");
      metaPlainBuf = await aesGcmDecrypt(
        kek,
        metaIv,
        b64ToBytes(slot.meta.ct),
        `AS-META-V1:${slotId}`
      );
    } catch (_err) {
      const err = new Error("Cryptographic authentication failed for NDA token.");
      err.code = "AUTH_FAILED";
      throw err;
    }

    const meta = JSON.parse(TEXT_DEC.decode(metaPlainBuf));
    const expiresMs = Date.parse(meta.expires_at);
    if (Number.isFinite(expiresMs) && Date.now() > expiresMs) {
      const err = new Error(`NDA token ${meta.nda_id} expired on ${meta.expires_at}. Please request renewal.`);
      err.code = "EXPIRED";
      throw err;
    }

    const scopes = Array.isArray(meta.scopes) ? meta.scopes : [];
    if (!scopes.includes(slug) || !slot.keys || !slot.keys[slug]) {
      const err = new Error(`NDA grant ${meta.nda_id} is not scoped for this vertical.`);
      err.code = "OUT_OF_SCOPE";
      err.authorizedScopes = scopes;
      err.meta = meta;
      throw err;
    }

    report("Unwrapping vertical AES-256-GCM content key...");
    const wk = slot.keys[slug];
    const cekRaw = await aesGcmDecrypt(
      kek,
      b64ToBytes(wk.iv),
      b64ToBytes(wk.ct),
      `AS-KEY-V1:${slotId}:${slug}`
    );
    const cekKey = await window.crypto.subtle.importKey(
      "raw",
      cekRaw,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    new Uint8Array(cekRaw).fill(0);

    report("Downloading & decrypting ASV1 WebAssembly vault...");
    const vResp = await fetch(`${basePath}assets/vault/${slug}.vault?v=3.3.0`, { cache: "no-store" });
    if (!vResp.ok) {
      throw new Error(`Unable to fetch encrypted vault (HTTP ${vResp.status}).`);
    }
    const vaultBuf = await vResp.arrayBuffer();
    const vaultBytes = new Uint8Array(vaultBuf);
    if (
      vaultBytes.length < 36 ||
      vaultBytes[0] !== 0x41 ||
      vaultBytes[1] !== 0x53 ||
      vaultBytes[2] !== 0x56 ||
      vaultBytes[3] !== 0x31
    ) {
      throw new Error("Invalid ASV1 encrypted vault header.");
    }

    const iv = vaultBytes.slice(8, 20);
    const ct = vaultBytes.slice(20);
    const plainBuf = await aesGcmDecrypt(cekKey, iv, ct, `ASV1:${slug}`);
    if (plainBuf.byteLength < 12) {
      throw new Error("Decrypted vault payload is truncated.");
    }
    const plainView = new DataView(plainBuf);
    const metaLen = plainView.getUint32(0, false);
    if (metaLen === 0 || 4 + metaLen >= plainBuf.byteLength) {
      throw new Error("Decrypted vault metadata length out of bounds.");
    }
    const briefingBytes = new Uint8Array(plainBuf, 4, metaLen);
    const briefing = JSON.parse(TEXT_DEC.decode(briefingBytes));
    const wasmSlice = new Uint8Array(plainBuf.slice(4 + metaLen));

    if (
      wasmSlice.length < 8 ||
      wasmSlice[0] !== 0x00 ||
      wasmSlice[1] !== 0x61 ||
      wasmSlice[2] !== 0x73 ||
      wasmSlice[3] !== 0x6d
    ) {
      throw new Error("Decrypted payload failed WebAssembly magic header verification.");
    }

    report("Instantiating Rust WebAssembly simulation engine...");
    const wasmResult = await WebAssembly.instantiate(wasmSlice, {});

    // Zero sensitive decrypted buffers after instantiation
    new Uint8Array(plainBuf).fill(0);
    wasmSlice.fill(0);

    saveSessionToken(canonical);

    try {
      window.dispatchEvent(
        new CustomEvent("alphasort:nda-unlocked", {
          detail: { slug, meta, briefing }
        })
      );
    } catch (_err) {
      /* ignore */
    }

    return {
      canonicalToken: canonical,
      meta,
      briefing,
      wasm: wasmResult.instance.exports
    };
  };

  window.ALPHASORT_VAULT = Object.freeze({
    canonicalizeToken,
    extractUrlFragmentToken,
    saveSessionToken,
    loadSessionToken,
    clearSessionToken,
    unlockVertical
  });
})();
