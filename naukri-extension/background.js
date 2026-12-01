/**
 * Background Service Worker
 * Routes API calls to .NET 10 API on behalf of content scripts and popups,
 * forwarding custom headers (such as X-Gemini-Api-Key) and eliminating CORS blocks.
 */

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'CALL_API') {
    const { url, method = 'POST', body, headers = {} } = request;

    fetch(url, {
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...headers
      },
      body: body ? JSON.stringify(body) : undefined
    })
      .then(async (response) => {
        const text = await response.text();
        let json;
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }

        if (!response.ok) {
          const errMessage = json?.error || `API responded with HTTP ${response.status}: ${text || response.statusText}`;
          sendResponse({ success: false, error: errMessage, statusCode: response.status });
          return;
        }

        sendResponse({ success: true, data: json });
      })
      .catch((error) => {
        console.error('[Background API Fetch Error]', error);
        sendResponse({ success: false, error: error.message || 'Failed to connect to API server' });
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
