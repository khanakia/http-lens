// =============================================================================
// HTTP Lens — Background Service Worker
// =============================================================================
// This runs in Chrome's background context (no DOM access). It has two jobs:
//   1. Dev auto-reload: connect to Vite's WS server and reload the extension
//      when source code changes are detected.
//   2. Request replay: receive requests from the panel and re-execute them
//      using fetch() (which has no CORS restrictions in this context).
// =============================================================================

// ── Dev Auto-Reload ─────────────────────────────────────────────────────────
//
// During development (`pnpm dev`), the Vite extensionReload plugin starts a
// WebSocket server on ws://localhost:8791. This function connects to it.
//
// Flow:
//   1. Service worker starts → connectDevReload() opens a WebSocket
//   2. Developer saves a file → Vite rebuilds → plugin sends "reload" message
//   3. This listener receives "reload" → calls chrome.runtime.reload()
//   4. Chrome unloads the entire extension and reloads it from dist/
//   5. The new service worker starts → connectDevReload() runs again
//
// In production, ws://localhost:8791 doesn't exist, so the WebSocket
// constructor fails → caught silently → no retry loop runs.
//
// Reconnect behavior:
//   - If the WS connection closes (Vite restarts, network hiccup), we retry
//     after 2 seconds. This ensures the reload mechanism recovers automatically.
//   - Chrome may kill idle service workers after ~30s. When it restarts the
//     worker (on next event), connectDevReload() runs again from the top-level call.
//
function connectDevReload() {
  try {
    const ws = new WebSocket("ws://localhost:8791");

    ws.onmessage = (event) => {
      if (event.data === "reload") {
        console.log("HTTP Lens: reloading extension...");
        // This unloads everything (service worker, panels, popups) and
        // reloads from the dist/ directory. Equivalent to clicking the
        // reload button on chrome://extensions.
        chrome.runtime.reload();
      }
    };

    ws.onclose = () => {
      // Connection lost — retry after 2 seconds.
      // Common causes: Vite process restarted, or this is the first
      // connection attempt before Vite is ready.
      setTimeout(connectDevReload, 2000);
    };
  } catch {
    // WebSocket constructor failed — we're in production or the dev
    // server isn't running. Do nothing.
  }
}

// Only connect in dev mode. In production builds, Vite replaces
// import.meta.env.MODE with "production" and tree-shakes the dead branch.
if (import.meta.env.MODE === "development") {
  connectDevReload();
}

// ── Request Replay ──────────────────────────────────────────────────────────
//
// The DevTools panel can't make cross-origin fetch() calls — it's subject to
// CORS restrictions. The service worker runs in the extension's background
// context, which has no CORS restrictions for fetch().
//
// Flow:
//   1. User clicks "Replay" in the panel → panel calls chrome.runtime.sendMessage()
//      with type "REPLAY_REQUEST" and the original request details
//   2. This listener receives the message → executes fetch() with the same
//      method, headers, and body as the original request
//   3. Reads the response (status, headers, body, timing)
//   4. Sends it back to the panel via sendResponse()
//   5. Panel displays the replayed response in ReplayView
//
// Note: `return true` at the bottom is required by Chrome's messaging API
// to indicate that sendResponse will be called asynchronously.
//
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "REPLAY_REQUEST") {
    const { url, method, headers, body } = message.payload;
    const start = performance.now();

    fetch(url, {
      method,
      headers,
      // GET and HEAD requests must not have a body per HTTP spec
      body: method !== "GET" && method !== "HEAD" ? body : undefined,
    })
      .then(async (response) => {
        const responseBody = await response.text();

        // Convert Headers iterator to a plain object for serialization
        const responseHeaders: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });

        sendResponse({
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
          body: responseBody,
          duration: Math.round(performance.now() - start),
        });
      })
      .catch((err) => {
        sendResponse({ error: err.message });
      });

    // Tell Chrome we'll call sendResponse asynchronously.
    // Without this, Chrome closes the message channel immediately.
    return true;
  }
});
