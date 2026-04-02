# GraphQL Network Inspector — Share Feature Mechanism

## Overview

The "Share" feature in the GraphQL Network Inspector extension shares request data **without sending anything over the network**. The URL `https://www.graphdev.app/?id=local-...` only contains a correlation ID — the actual data travels through Chrome's internal extension messaging system.

## Step-by-step Flow

### 1. User Clicks "Share" in DevTools Panel

The `shareNetworkRequest` function:
- Serializes the full request data (URL, headers, body, response, status, timing) into a JSON string
- Stores it in **React state** inside the devtools panel
- Generates a unique local ID using a timestamp-based ID generator (not a real UUID, just `"local-" + timestamp.toString(36)`)
- Opens `https://www.graphdev.app/draft?sessionId=<local-id>` in a new tab

### 2. graphdev.app Page Loads

The extension manifest declares a **content script** that runs on `https://www.graphdev.app/draft?*`:

```js
// contentScript_export.js
const sessionId = params.get("sessionId");
chrome.runtime.sendMessage({ message: "ready", sessionId: sessionId }, function(response) {
    if (response.message === "draft") {
        insertDraftPayload(response.payload); // injects into DOM
    }
});
```

The content script sends a `"ready"` message back to the extension, including the `sessionId`.

### 3. Extension Responds with the Payload

Back in the DevTools panel, a `runtime.onMessage` listener matches the `sessionId` and sends the full serialized request data as the message response:

```js
if (e.message === "ready" && e.sessionId === r) {
    n({ message: "draft", payload: i }); // 'i' is the stored JSON payload
}
```

### 4. Content Script Injects Data into the Page DOM

```js
const div = document.createElement("div");
div.id = "graphDev__draftPayload";
div.style.display = "none";
div.textContent = payload; // the full JSON
document.body.appendChild(div);
```

### 5. graphdev.app Reads from the DOM

The React app on graphdev.app reads `document.getElementById("graphDev__draftPayload").textContent`, parses the JSON, and renders it.

## How Cross-Tab Communication Works

The DevTools panel and graphdev.app are in **different tabs**, but they're both part of the **same Chrome extension**. All extension contexts — DevTools panels, content scripts, background service workers — share a single `chrome.runtime` messaging bus. Tab boundaries don't apply.

The mechanism uses Chrome's **`sendResponse` callback pattern**:

1. The content script calls `chrome.runtime.sendMessage(msg, callback)` — this broadcasts to all extension listeners
2. The DevTools panel has a `chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {...})` — the third parameter `sendResponse` is a one-shot callback Chrome provides
3. The DevTools panel calls `sendResponse({payload})`, which Chrome routes back to the content script's original callback

```
Content script (graphdev.app tab)
  —— sendMessage({ready, sessionId}) ——→  chrome.runtime message bus
                                              ↓
                                     DevTools panel receives it
                                     (matches sessionId, reads React state)
                                              ↓
  ←—— sendResponse({payload}) ————————  sends payload back

Content script receives payload in callback
  → injects into DOM as hidden <div>
    → graphdev.app reads it from DOM
```

The `sessionId` ensures the **correct** DevTools panel instance responds (in case multiple panels are open for different tabs).

## Key Takeaways

- **Zero network transfer** of GraphQL data. Everything stays within Chrome's internal extension messaging.
- The URL's `?id=local-...` is just a correlation key to match the content script's "ready" message with the correct payload in DevTools state.
- The content script only runs on `https://www.graphdev.app/draft?*` (declared in `manifest.json`).
- Cross-tab communication works because all extension contexts (DevTools panel, content scripts, background worker) share one `chrome.runtime` messaging channel — tab boundaries are irrelevant.
- The serialized payload includes: URL, status, method, timing, response size, request headers, request body, response headers, and response body.
