# HTTP Lens — Dev Auto-Reload System

## The Problem

Chrome extensions have **no hot module replacement (HMR)**. Unlike a normal React app served by Vite, a DevTools panel runs inside a Chrome-controlled iframe that only accepts extension-local URLs (`chrome-extension://...`). Vite's dev server (`http://localhost:5173`) cannot serve the panel — Chrome silently rejects external URLs in `chrome.devtools.panels.create()`.

Without auto-reload, the development workflow is painful:
1. Save a file
2. Go to `chrome://extensions`
3. Click the reload button on the extension
4. Close and reopen DevTools
5. All previously captured network requests are lost

## The Solution

We built a 3-part system: **Vite plugin** → **WebSocket** → **Extension reload + Request persistence**.

```
  ┌──────────┐    save file    ┌─────────────────────────────────────┐
  │  Editor  │ ──────────────→ │  Vite (pnpm dev = build --watch)   │
  └──────────┘                 │                                     │
                               │  1. Detects file change             │
                               │  2. Rebuilds → writes to dist/      │
                               │  3. closeBundle() hook fires        │
                               └──────────────┬──────────────────────┘
                                              │
                                              │ broadcasts "reload"
                                              │ via WebSocket (:8791)
                                              │
                          ┌───────────────────┼───────────────────┐
                          │                   │                   │
                          ▼                   ▼                   │
               ┌─────────────────┐  ┌─────────────────┐          │
               │ Service Worker  │  │   Panel (React)  │          │
               │                 │  │                  │          │
               │ Receives        │  │ Receives         │          │
               │ "reload" msg    │  │ "reload" msg     │          │
               │       │         │  │       │          │          │
               │       ▼         │  │       ▼          │          │
               │ chrome.runtime  │  │ location.reload()│          │
               │ .reload()       │  │                  │          │
               └────────┬────────┘  └────────┬─────────┘          │
                        │                    │                    │
                        │  Extension         │  Panel refreshes   │
                        │  reloads from      │  with new JS/CSS   │
                        │  dist/             │  from dist/        │
                        │                    │                    │
                        ▼                    ▼                    │
               ┌─────────────────────────────────────┐           │
               │  Panel remounts → hydrate() runs    │           │
               │  → Requests restored from           │           │
               │    chrome.storage.session            │           │
               └─────────────────────────────────────┘           │
                                                                  │
                                              WebSocket Server ───┘
                                              (ws://localhost:8791)
```

## The Three Components

### 1. Vite Plugin — `extensionReload()` (vite.config.ts)

**What it does:** Starts a WebSocket server and broadcasts "reload" after each build.

**File:** `vite.config.ts` → `extensionReload()` function

```typescript
function extensionReload(): Plugin {
  // Only active when --watch flag is present (pnpm dev)
  const isWatch = process.argv.includes("--watch");

  return {
    name: "extension-reload",
    buildStart() {
      // Start WS server on port 8791 (once, on first build)
    },
    closeBundle() {
      // After Vite writes all files to dist/, broadcast "reload"
      // to all connected WebSocket clients
    },
  };
}
```

**Key details:**
- **Only runs in watch mode.** Checks `process.argv.includes("--watch")`. During `pnpm build` (no `--watch`), the plugin does nothing — no server started.
- **Port 8791.** Arbitrary choice, unlikely to conflict with common dev ports (3000, 5173, 8080, etc).
- **EADDRINUSE handling.** If another `pnpm dev` is already running on that port, the `wss.on("error")` handler silently ignores it. The second instance simply won't have its own reload server.
- **Vite hook: `buildStart`.** Runs at the beginning of each build cycle. We create the WS server here so it's ready before the first `closeBundle`.
- **Vite hook: `closeBundle`.** Runs after all output files are written to `dist/`. This is the moment the new code is ready to load — we broadcast "reload" to all clients.

### 2. Service Worker WebSocket Client (service-worker.ts)

**What it does:** Connects to the Vite WS server and calls `chrome.runtime.reload()` on signal.

**File:** `src/background/service-worker.ts` → `connectDevReload()` function

```typescript
function connectDevReload() {
  const ws = new WebSocket("ws://localhost:8791");
  ws.onmessage = (event) => {
    if (event.data === "reload") chrome.runtime.reload();
  };
  ws.onclose = () => setTimeout(connectDevReload, 2000); // auto-reconnect
}

// Only runs in dev mode — tree-shaken out of production builds
if (import.meta.env.MODE === "development") {
  connectDevReload();
}
```

**Key details:**
- **Only included in dev builds.** Guarded by `import.meta.env.MODE === "development"`. In production, Vite replaces this with `"production" === "development"` → `false`, and tree-shakes the entire `connectDevReload` function away (verified: service worker is 0.44 KB in prod vs 0.66 KB in dev).
- **`pnpm dev` uses `--mode development`** to ensure `import.meta.env.MODE` is `"development"`. `pnpm build` uses Vite's default production mode.
- **`chrome.runtime.reload()`** is the equivalent of clicking the reload button on `chrome://extensions`. It unloads the entire extension (service worker, panels, popups) and reloads it from `dist/`.
- **Auto-reconnect on close.** If the WebSocket drops (Vite restarted, connection timeout), it retries after 2 seconds.
- **Chrome service worker lifecycle.** Chrome may terminate idle service workers after ~30 seconds. When it restarts the worker (triggered by an event like a message), the top-level call runs again.

### 3. Panel WebSocket Client (App.tsx)

**What it does:** Connects to the same WS server and calls `location.reload()` on signal.

**File:** `src/panel/App.tsx` → `useEffect` hook

```typescript
useEffect(() => {
  if (import.meta.env.MODE !== "development") return;
  const ws = new WebSocket("ws://localhost:8791");
  ws.onmessage = (e) => {
    if (e.data === "reload") location.reload();
  };
  ws.onclose = () => {};
  return () => ws.close();
}, []);
```

**Key details:**
- **Only runs in dev mode.** Guarded by `import.meta.env.MODE !== "development"` early return. In production builds, the WebSocket is never created.
- **`location.reload()`** refreshes the panel iframe. After reload, the browser fetches the new `panel-{hash}.js` and `panel-{hash}.css` from `dist/assets/`.
- **No reconnect needed.** If the connection drops, the extension is probably reloading anyway (service worker triggered it).
- **Cleanup on unmount.** `return () => ws.close()` prevents leaked WebSocket connections.
- **Why both service worker AND panel reload?** The service worker's `chrome.runtime.reload()` reloads the extension's background scripts and re-registers panels, but the existing panel iframe may not refresh on its own. The panel's `location.reload()` guarantees the React app picks up the new bundle.

## Request Persistence Across Reloads

Without persistence, every reload would lose all captured requests. We use `chrome.storage.session` to solve this.

### How It Works

**File:** `src/panel/stores/requestStore.ts`

**Storage API:** `chrome.storage.session`
- Extension-scoped key-value storage
- **Survives extension reloads** (what we need)
- **Clears when the browser closes** (appropriate for ephemeral network data)
- Requires `"storage"` permission in `manifest.json`
- Default quota: ~10 MB

**Storage key:** `"httplens_requests"`

### Write Path

Every time a request is captured or imported, the entire requests array is written to storage:

```
User navigates a page
  → chrome.devtools.network.onRequestFinished fires
    → useNetworkRequests hook processes the HAR entry
      → store.addRequest(request)
        → Zustand set() updates state with new request
        → persistRequests() writes full requests[] to chrome.storage.session
```

**Code (requestStore.ts:61-66):**
```typescript
addRequest: (request) =>
  set((state) => {
    const next = [...state.requests, request];
    persistRequests(next);  // ← writes to chrome.storage.session
    return { requests: next };
  }),
```

### Read Path (Hydration)

On app mount, stored requests are loaded back into Zustand state:

```
App mounts
  → useEffect calls hydrate()
    → chrome.storage.session.get("httplens_requests")
      → if data exists: set({ requests: stored, hydrated: true })
      → if empty: set({ hydrated: true })
```

**Code (requestStore.ts:48-59):**
```typescript
hydrate: () => {
  try {
    chrome?.storage?.session?.get(STORAGE_KEY, (result) => {
      const stored = result?.[STORAGE_KEY];
      if (Array.isArray(stored) && stored.length > 0) {
        set({ requests: stored, hydrated: true });
      } else {
        set({ hydrated: true });
      }
    });
  } catch {
    set({ hydrated: true });
  }
},
```

### Clear Path

When the user clicks "Clear", both state and storage are wiped:

```
User clicks Clear in Toolbar
  → store.clearRequests()
    → persistRequests([])  ← writes empty array to storage
    → set({ requests: [], selectedId: null, diffIds: null })
```

## Complete Reload Timeline

Here's exactly what happens when you save a file during development:

```
T+0ms     You press Cmd+S in your editor
T+10ms    Vite detects the file change (fs watcher)
T+50ms    Vite starts rebuilding (transforms, bundles, writes to dist/)
T+500ms   Vite finishes → closeBundle() fires
T+501ms   extensionReload plugin sends "reload" to all WS clients
T+502ms   Service worker receives "reload"
T+502ms   Panel receives "reload"
T+503ms   Service worker calls chrome.runtime.reload()
T+503ms   Panel calls location.reload()
T+504ms   Chrome begins unloading the extension
T+510ms   Chrome reloads extension from dist/ (reads manifest, starts new service worker)
T+520ms   Panel iframe reloads → fetches new panel-{hash}.js from dist/
T+550ms   React mounts → hydrate() runs
T+560ms   chrome.storage.session.get() returns stored requests
T+565ms   Zustand state populated → RequestList renders with all previous requests
T+600ms   Done. New code is running, old requests are visible.
```

**Total time: ~600ms** from save to seeing your changes, with requests preserved.

## Setup Steps

### First Time
1. `pnpm build` — creates the initial `dist/` folder
2. `chrome://extensions` → Developer Mode → Load unpacked → select `http-lens/dist`
3. Open DevTools on any page → "HTTP Lens" tab should appear

### Development
1. `pnpm dev` — starts Vite in watch mode + WS reload server on :8791
2. Edit any file → save → extension + panel auto-reload in ~600ms
3. Captured requests are preserved across reloads

### Stopping
- `Ctrl+C` in the terminal to stop `pnpm dev`
- The WS server shuts down, extension keeps running (just no more auto-reload)

## Why Not These Alternatives?

### Why not Vite HMR via dev server?

`chrome.devtools.panels.create()` only accepts **relative URLs within the extension**. We tried pointing it to `http://localhost:5173/src/panel/index.html` — Chrome silently rejects it and creates no panel tab. This is a hard Chrome API restriction, not a configuration issue.

### Why not `@crxjs/vite-plugin`?

CRXJS is a popular Chrome extension Vite plugin that provides HMR. However:
- Its v2 beta has compatibility issues with Vite 6
- It takes over the entire build config (manifest handling, content scripts, etc.)
- Our WebSocket approach is simpler (~40 lines of code total) and we understand every part of it

### Why not polling / file watching in the extension?

- Polling `dist/` for changes would require filesystem access (not available in extensions)
- `chrome.alarms` has a minimum interval of 1 minute (too slow)
- WebSocket gives instant notification with near-zero overhead

### Why `chrome.storage.session` instead of `chrome.storage.local`?

- `session` clears when the browser closes — appropriate for ephemeral network request data
- `local` persists forever — stale request data from old sessions would accumulate
- Both survive extension reloads (which is what we need for dev workflow)

## File Reference

| File | Role in reload system |
|------|----------------------|
| `vite.config.ts` | `extensionReload()` plugin — WS server, broadcasts "reload" on build |
| `src/background/service-worker.ts` | `connectDevReload()` — WS client, calls `chrome.runtime.reload()` (dev only via `import.meta.env.MODE`) |
| `src/panel/App.tsx` | `useEffect` hook — WS client, calls `location.reload()` (dev only via `import.meta.env.MODE`) |
| `src/panel/stores/requestStore.ts` | `persistRequests()` / `hydrate()` — saves/restores requests |
| `src/vite-env.d.ts` | Vite client type declarations — makes `import.meta.env` available to TypeScript |
| `manifest.json` | `"permissions": ["storage"]` — required for chrome.storage.session |
| `package.json` | `"dev": "vite build --watch --mode development"` — triggers watch mode + dev mode |

## Debugging

**Reload not working?**
1. Check that `pnpm dev` is running (should show "Extension reload server on ws://localhost:8791")
2. Check the service worker status on `chrome://extensions` → HTTP Lens → "service worker" link
3. Open the service worker console → look for "HTTP Lens: reloading extension..." log
4. Check port 8791: `lsof -i:8791` should show a node process

**Requests not persisting?**
1. Verify `"storage"` is in `manifest.json` permissions
2. Check the DevTools panel console for storage errors
3. Inspect storage: in the service worker console, run `chrome.storage.session.get("httplens_requests", console.log)`

**Port 8791 already in use?**
- Kill the old process: `lsof -ti:8791 | xargs kill`
- Or restart your terminal and run `pnpm dev` again
