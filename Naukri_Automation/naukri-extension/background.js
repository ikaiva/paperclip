/**
 * Background Service Worker
 *
 * Generic JSON proxy so popup/content can call the Paperclip backend without
 * CORS blocks while the API seam (api.js) is in mock mode. When the seam is
 * switched to live mode, this is the transport it uses.
 *
 * Privacy + security rules (architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md):
 *   - No AI provider key is ever forwarded from the client. Provider keys are
 *     server-side; development-only BYOK remains [Open decision D6] and has no
 *     implementation here.
 *   - No candidate identity data is logged. Errors report status/category
 *     only — never raw response bodies, which could contain candidate data.
 */

const FORBIDDEN_HEADERS = [
  'x-gemini-api-key',
  'x-api-key',
  'api-key',
  'x-openai-api-key'
];

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'CALL_API') {
    const { url, method = 'GET', body, headers = {} } = request;

    // Strip any client-supplied secret header; the backend owns credentials.
    const safeHeaders = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
    Object.keys(headers || {}).forEach((k) => {
      if (FORBIDDEN_HEADERS.indexOf(String(k).toLowerCase()) === -1) {
        safeHeaders[k] = headers[k];
      }
    });

    fetch(url, {
      method,
      headers: safeHeaders,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'include' // session cookie, when the identity provider exists [D2]
    })
      .then(async (response) => {
        let json = null;
        try { json = await response.json(); } catch (_) { json = null; }

        if (!response.ok) {
          // Report only a safe category — never the raw body.
          const code = (json && (json.code || json.error)) || `http.${response.status}`;
          sendResponse({ success: false, code: String(code), statusCode: response.status });
          return;
        }
        sendResponse({ success: true, data: json });
      })
      .catch((error) => {
        // Network-level failure only; no response data involved.
        sendResponse({ success: false, code: 'network.unreachable', statusCode: 0 });
        void error;
      });

    return true; // Keep channel open for async fetch response
  }
});

// ==========================================
// DEV-ONLY AUTO-RELOAD (no-op in production; safe if server absent)
// Requires `npm run dev` (dev-server.cjs on http://127.0.0.1:35729).
// ==========================================
(function setupDevAutoReload() {
  const DEV_RELOAD_URL = 'http://127.0.0.1:35729/reload-token';
  let lastToken = null;

  async function checkReload() {
    try {
      const res = await fetch(DEV_RELOAD_URL, { cache: 'no-store' });
      if (!res.ok) return;
      const token = (await res.text()).trim();
      if (lastToken !== null && token !== lastToken) { chrome.runtime.reload(); return; }
      lastToken = token;
    } catch { /* dev server not running; ignore */ }
  }

  try {
    if (chrome.alarms && chrome.alarms.create) {
      chrome.alarms.create('paperclip-dev-reload', { periodInMinutes: 1 / 60 });
      chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'paperclip-dev-reload') checkReload(); });
    }
    checkReload();
  } catch { /* ignore */ }
})();
