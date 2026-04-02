# HTTP Lens — Architecture & Technical Documentation

## Overview

HTTP Lens is a Chrome DevTools extension for debugging HTTP and GraphQL network requests. It renders as a panel tab inside Chrome DevTools, capturing all network traffic from the inspected page via the `chrome.devtools.network` API.

**Tech Stack:** React 19, TypeScript 5.7, Tailwind CSS 4, Zustand 5, Vite 6, Chrome Manifest V3

---

## Project Structure

```
http-lens/
├── public/                          # Static assets copied to dist/ by Vite
│   ├── devtools.html                # DevTools entry page (loaded by Chrome)
│   ├── devtools.js                  # Registers the "HTTP Lens" DevTools panel
│   ├── manifest.json                # Chrome Extension Manifest V3
│   └── icons/                       # Extension icons (16, 32, 48, 128px PNGs)
│
├── src/
│   ├── background/
│   │   └── service-worker.ts        # Background service worker: request replay + dev auto-reload
│   │
│   ├── panel/                       # React app rendered inside the DevTools panel
│   │   ├── index.html               # HTML shell for the panel
│   │   ├── main.tsx                 # React DOM root + StrictMode wrapper
│   │   ├── App.tsx                  # Root layout component
│   │   │
│   │   ├── components/
│   │   │   ├── Toolbar.tsx          # Top bar: title, request count, diff/export/import/clear
│   │   │   ├── SearchBar.tsx        # Filter row: text search, domain filter, method, status, type toggles
│   │   │   ├── RequestList.tsx      # Left sidebar: scrollable list of captured requests
│   │   │   ├── RequestDetail.tsx    # Right pane: tabbed detail view for selected request
│   │   │   ├── HeadersView.tsx      # "Headers" tab: general info + req/res headers as JSON
│   │   │   ├── BodyView.tsx         # "Request"/"Response" tab: body with JSON auto-parse
│   │   │   ├── RawView.tsx          # "Raw" tab: raw response text with copy button
│   │   │   ├── JsonViewer.tsx       # Reusable collapsible JSON tree with copy-on-hover
│   │   │   ├── GraphQLView.tsx      # "GraphQL" tab: operation name, query, variables
│   │   │   ├── SchemaViewer.tsx     # Schema browser for introspection responses
│   │   │   ├── ReplayView.tsx       # "Replay" tab: re-send request, view new response
│   │   │   └── DiffView.tsx         # Side-by-side diff of two selected requests
│   │   │
│   │   │
│   │   ├── hooks/
│   │   │   ├── useNetworkRequests.ts  # Listens to chrome.devtools.network.onRequestFinished
│   │   │   ├── useFilter.ts          # Memoized filtering by search/domain/method/status/type
│   │   │   └── useDiff.ts            # Resolves diffIds to actual request objects
│   │   │
│   │   ├── stores/
│   │   │   └── requestStore.ts      # Zustand store: requests[], selectedId, diffIds, filters
│   │   │
│   │   ├── types/
│   │   │   └── index.ts             # All TypeScript interfaces and type unions
│   │   │
│   │   └── utils/
│   │       ├── graphql.ts           # GraphQL detection + operation name extraction
│   │       ├── replay.ts            # Sends replay message to service worker
│   │       ├── curl.ts             # Convert request to cURL command string
│   │       ├── diff.ts              # Recursive JSON diff algorithm
│   │       ├── copy.ts              # Clipboard API with fallback
│   │       ├── export.ts            # Export requests as JSON or HAR format
│   │       └── import.ts            # Import from JSON or HAR files
│   │
│   └── vite-env.d.ts                # Vite client type declarations (import.meta.env)
│   │
│   └── styles/
│       └── index.css                # Tailwind CSS entry point (@import "tailwindcss")
│
├── manifest.json                    # Root copy (public/manifest.json is canonical)
├── vite.config.ts                   # Multi-entry Vite build config
├── tsconfig.json                    # TypeScript strict mode config
└── package.json                     # Dependencies and scripts
```

---

## Entry Points & Chrome Extension Lifecycle

### How Chrome Loads the Extension

```
chrome://extensions (load unpacked → dist/)
  │
  ├── manifest.json
  │     ├── devtools_page: "devtools.html"     → loaded when DevTools opens
  │     └── background.service_worker: "service-worker.js"  → loaded on extension install
  │
  ├── devtools.html → devtools.js
  │     └── chrome.devtools.panels.create("HTTP Lens", ..., "src/panel/index.html")
  │           └── Panel iframe loads src/panel/index.html → main.tsx → App.tsx
  │
  └── service-worker.js
        ├── [dev only] connectDevReload() → WS client for auto-reload
        └── chrome.runtime.onMessage listener (handles REPLAY_REQUEST)
```

### Execution Contexts

| Context | File | Runs When | APIs Available |
|---------|------|-----------|----------------|
| DevTools page | `devtools.html` + `devtools.js` | DevTools opened for any tab | `chrome.devtools.panels` |
| Panel | `src/panel/` (React app) | User clicks "HTTP Lens" tab | `chrome.devtools.network`, `chrome.runtime` |
| Service Worker | `src/background/service-worker.ts` | Extension installed/woken | `chrome.runtime`, `fetch()` (no CORS) |

---

## Data Model

### Core Types (src/panel/types/index.ts)

```typescript
interface NetworkRequest {
  id: string                        // "req_{timestamp}_{counter}"
  url: string                       // Full URL
  method: string                    // GET, POST, PUT, PATCH, DELETE, OPTIONS
  status: number                    // HTTP status code
  statusText: string                // "OK", "Not Found", etc.
  timestamp: number                 // Unix ms when request started
  duration: number                  // Total time in ms
  size: number                      // Response content size in bytes
  mimeType: string                  // Response MIME type
  requestHeaders: Header[]          // Array of {name, value} pairs
  responseHeaders: Header[]         // Array of {name, value} pairs
  requestBody: string | null        // POST/PUT body as string, null for GET
  responseBody: string | null       // Response content as string
  graphql: GraphQLInfo | null       // Populated if request is detected as GraphQL
  isReplay: boolean                 // true if this was a replayed request
  originalRequestId: string | null  // ID of the original request (if replay)
}

interface Header {
  name: string
  value: string
}

interface GraphQLInfo {
  operationName: string | null      // Extracted from query or request body
  query: string                     // The GraphQL query string
  variables: Record<string, unknown> | null
  isIntrospection: boolean          // true if query contains __schema or __type
}

interface FilterState {
  search: string                    // Free text filter (URL or operation name)
  method: string | null             // "GET", "POST", etc. or null for all
  statusRange: string | null        // "2xx", "3xx", "4xx", "5xx" or null
  type: "all" | "graphql" | "rest"  // Filter by request type
  domain: string                    // Domain filter: "api.example.com" to include,
                                    // "-cdn.example.com" to exclude, comma-separated
}

type DetailTab = "headers" | "request" | "response" | "raw" | "graphql" | "replay"
```

---

## State Management (Zustand)

### Store: requestStore.ts

Single Zustand store managing all application state.

```typescript
interface RequestStore {
  // State
  requests: NetworkRequest[]        // All captured/imported requests
  selectedId: string | null         // Currently selected request ID
  diffIds: [string, string] | null  // Two request IDs being compared
  diffMode: boolean                 // Whether diff selection mode is active
  filters: FilterState              // Active filter criteria
  hydrated: boolean                 // True after requests restored from chrome.storage.session

  // Actions
  addRequest(request: NetworkRequest): void
  selectRequest(id: string | null): void
  clearRequests(): void             // Clears all requests, resets selection
  setFilter(filter: Partial<FilterState>): void
  toggleDiffMode(): void            // Toggles diff mode, resets diffIds
  setDiffIds(ids: [string, string] | null): void
  toggleDiffSelection(id: string): void  // Builds diffIds pair from clicks
  importRequests(requests: NetworkRequest[]): void  // Appends imported requests
  hydrate(): void                   // Restore requests from chrome.storage.session
}
```

**Data flow:**
```
chrome.devtools.network.onRequestFinished
  → useNetworkRequests hook
    → store.addRequest()
      → RequestList re-renders (via useFilteredRequests)
        → user clicks → store.selectRequest()
          → RequestDetail re-renders with selected request
```

---

## Network Capture

### useNetworkRequests Hook (src/panel/hooks/useNetworkRequests.ts)

Attaches a listener to `chrome.devtools.network.onRequestFinished` on mount.

**How it works:**
1. Each finished request arrives as a HAR entry object
2. The hook extracts: URL, method, status, headers, timing, size, MIME type
3. Calls `entry.getContent(callback)` to asynchronously get the response body
4. Runs `detectGraphQL()` to check if it's a GraphQL request
5. Constructs a `NetworkRequest` object and calls `store.addRequest()`

**ID generation:** `"req_" + Date.now() + "_" + incrementingCounter` — unique within a session.

**Important:** `getContent()` is async — the request body is fetched in a callback, so there's a brief delay between the request appearing and its response body being available.

---

## GraphQL Detection (src/panel/utils/graphql.ts)

### detectGraphQL(url: string, body: string | null): GraphQLInfo | null

**Detection logic (in order):**
1. If URL contains `/graphql` (case-insensitive) → likely GraphQL
2. If request body exists, try to parse as JSON:
   - If parsed object has a `query` field (string) → it's a GraphQL request
   - If parsed is an array where `[0].query` exists → it's a batched GraphQL request
3. If neither condition matches → returns `null` (not GraphQL)

**Operation name extraction:**
- First checks `body.operationName` field
- Falls back to regex: `/(?:query|mutation|subscription)\s+(\w+)/`

**Introspection detection:**
- Returns `isIntrospection: true` if query string contains `__schema` or `__type`

**Batched queries:**
- For arrays, concatenates all queries with `\n\n---\n\n` separator
- Operation name shows `"Batch ({count})"` if no explicit name

---

## Request Replay

### Architecture

The DevTools panel cannot make arbitrary cross-origin `fetch()` calls. The background service worker can (it runs in the extension's origin with no CORS restrictions).

```
Panel                           Service Worker
  │                                │
  ├── chrome.runtime.sendMessage ──→ chrome.runtime.onMessage
  │   { type: "REPLAY_REQUEST",    │   │
  │     payload: {url, method,     │   ├── fetch(url, {method, headers, body})
  │       headers, body} }         │   │
  │                                │   ├── await response.text()
  │                                │   ├── extract headers
  ←── sendResponse({status,    ────┤   │
  │     statusText, headers,       │   └── sendResponse()
  │     body, duration})           │
  │                                │
  └── Display response in          │
      ReplayView component         │
```

### replay.ts (Panel Side)

```typescript
async function replayRequest(request: NetworkRequest): Promise<ReplayResponse>
```
- Filters out invalid headers before sending: HTTP/2 pseudo-headers (`:authority`, `:method`, `:path`, `:scheme`), `host`, `connection`, `content-length`
- Converts remaining `requestHeaders` to `Record<string, string>` for fetch
- Checks `chrome.runtime` is available before sending (shows clear error if disconnected)
- Sends `chrome.runtime.sendMessage` with `type: "REPLAY_REQUEST"`
- Returns a Promise that resolves with `ReplayResponse`

### service-worker.ts (Background Side)

- Listens for `message.type === "REPLAY_REQUEST"`
- Executes `fetch()` with the original request's method, headers, and body
- Measures duration with `performance.now()`
- Returns `true` from the listener (required for async `sendResponse`)
- Skips body for GET/HEAD methods

---

## UI Component Tree

```
App
├── Toolbar
│   ├── Title + request count
│   ├── Diff mode toggle button
│   ├── Export dropdown (JSON / HAR)
│   ├── Import button (hidden file input)
│   └── Clear button
│
├── SearchBar
│   ├── Text search input (URL / operation name)
│   ├── Domain filter input (include/exclude with "-" prefix, comma-separated)
│   ├── Method select dropdown
│   ├── Status range select dropdown
│   └── Type toggle buttons (All / GraphQL / REST)
│
└── Main content (flex row, resizable sidebar via drag handle)
    ├── RequestList (resizable, 200-800px, default 320px)
    │   └── RequestRow × N
    │       ├── Row 1: Method badge + Status code + URL path + badges + Duration
    │       └── Row 2: Hostname (gray, below the path)
    │
    └── Detail pane (flex-1, right side)
        ├── [Normal mode] RequestDetail
        │   ├── Tab bar: Headers | Request | Response | Raw | GraphQL* | Replay | [Copy as cURL]
        │   │   (* GraphQL tab only shown if request.graphql is not null)
        │   │
        │   └── Tab content:
        │       ├── HeadersView → General info + JsonViewer × 2 (req/res headers)
        │       ├── BodyView (Request) → JsonViewer or raw text
        │       ├── BodyView (Response) → JsonViewer or raw text
        │       ├── RawView → raw text + copy button
        │       ├── GraphQLView → operation name + query + JsonViewer (variables)
        │       │   └── SchemaViewer (if introspection) → type list + field details
        │       └── ReplayView → replay button + response display
        │
        └── [Diff mode] DiffView
            ├── Left/Right request summary
            └── Diff sections (request headers, response headers, req body, res body)
                └── DiffRow × N (color-coded: green=added, red=removed, yellow=changed)
```

---

## JsonViewer Component (src/panel/components/JsonViewer.tsx)

The core reusable component used across all detail views.

**Features:**
- Recursive rendering of any JSON-compatible data
- Collapsible nodes (objects and arrays) — auto-expanded to depth 3
- Syntax highlighting via Tailwind classes:
  - Keys: `text-purple-400`
  - Strings: `text-green-400`
  - Numbers: `text-blue-400`
  - Booleans: `text-yellow-400`
  - Null: `text-gray-500`
- Copy button (appears on hover) at the root level
- Auto-parses string values that contain valid JSON (recursively renders them as objects)
- Shows array length `[N]` and object size `{N}` in collapsed state
- Left border lines (`border-l border-gray-700`) for visual nesting

**Props:**
```typescript
interface JsonViewerProps {
  data: unknown           // Any JSON-serializable value
  label?: string          // Optional section label above the viewer
  defaultExpanded?: boolean  // Whether nodes start expanded (default: true)
}
```

---

## Filtering (src/panel/hooks/useFilter.ts)

### useFilteredRequests(): NetworkRequest[]

Memoized filtering pipeline applied in order:

1. **Text search** — case-insensitive match against `request.url` or `request.graphql.operationName`
2. **Method filter** — exact match on `request.method`
3. **Status range** — first digit of status code matches (e.g., `"4xx"` matches status 404)
4. **Type filter** — `"graphql"` requires `request.graphql !== null`, `"rest"` requires `request.graphql === null`
5. **Domain filter** — comma-separated domain rules with include/exclude support:
   - `"api.example.com"` → only show requests matching this domain (partial match)
   - `"-analytics.google.com"` → exclude requests matching this domain
   - `"api.example.com, -cdn.example.com"` → show api, exclude cdn
   - Exclude rules are checked first (any match → reject), then include rules (at least one must match)

All filters are AND-combined. Returns the full `requests` array if no filters are active.

---

## Diff Engine (src/panel/utils/diff.ts)

### diffObjects(left, right, path?): DiffEntry[]

Recursive JSON diff algorithm. Returns flat array of diff entries.

```typescript
type DiffType = "added" | "removed" | "changed" | "unchanged"

interface DiffEntry {
  path: string        // Dot-separated path, e.g. "data.user.name"
  type: DiffType
  left?: unknown      // Value in left object
  right?: unknown     // Value in right object
}
```

**Algorithm:**
1. If values are identical (`===`) → `unchanged`
2. If types differ, or either is null/primitive → `added`, `removed`, or `changed`
3. If both are objects → recursively diff all keys from both objects
4. For arrays — treated as objects with numeric keys (not element-wise diff)

**DiffView usage:**
- Diffs four sections: request headers, response headers, request body, response body
- Headers are converted to `Record<string, string>` before diffing
- Bodies are JSON-parsed if possible, diffed as raw strings otherwise
- Only sections with changes are displayed

---

## Export/Import

### Export (src/panel/utils/export.ts)

**exportAsJson(requests):**
- Serializes the full `NetworkRequest[]` array as pretty-printed JSON
- Downloads as `http-lens-export-{timestamp}.json`

**exportAsHar(requests):**
- Converts to HAR 1.2 format with creator `"HTTP Lens"`
- Maps each request to a HAR entry with request/response/timing sections
- Downloads as `http-lens-export-{timestamp}.har`

### Import (src/panel/utils/import.ts)

**importFile(file: File): Promise<NetworkRequest[]>**
- Reads file as text via FileReader
- Auto-detects format:
  - If JSON has `log.entries` → HAR format → `importHar()`
  - If JSON is an array → HTTP Lens JSON format (pass through)
- HAR import re-generates IDs (`"import_{timestamp}_{counter}"`) and runs `detectGraphQL()` on each entry

---

## Copy as cURL (src/panel/utils/curl.ts)

### toCurl(request: NetworkRequest): string

Converts a captured request to a ready-to-paste cURL command. Available via "Copy as cURL" button in the RequestDetail tab bar.

**Output format:**
```bash
curl -X POST \
  'https://api.example.com/graphql' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer xxx' \
  --data-raw '{"query":"{ user { name } }"}' \
  --compressed
```

**Header filtering:**
- Skips HTTP/2 pseudo-headers (`:authority`, `:method`, `:path`, `:scheme`)
- Skips `host` (curl sets it from URL) and `content-length` (curl calculates it)
- Uses `--data-raw` (not `--data`) to prevent `@` file interpretation
- Adds `--compressed` if `accept-encoding` header is present
- Single quotes are escaped with `'\''` for shell safety

---

## Resizable Sidebar (App.tsx)

The request list sidebar is resizable via a drag handle between the list and the detail pane.

- **Min width:** 200px
- **Max width:** 800px
- **Default:** 320px
- **Handle:** 4px wide div with `cursor-col-resize`, highlights blue on hover/drag
- **Implementation:** `mousedown` on handle → `mousemove` updates width via state → `mouseup` ends drag. Uses `useRef` for drag state to avoid re-renders during drag.

---

## Dev / Production Build Modes

Dev reload code (`connectDevReload()` in service worker, WebSocket `useEffect` in App.tsx) is **conditionally included** based on `import.meta.env.MODE`:

- **`pnpm dev`** → `--mode development` → `import.meta.env.MODE === "development"` → dev reload code runs
- **`pnpm build`** → default production mode → `import.meta.env.MODE === "production"` → Vite replaces the condition with `false` and tree-shakes the dead code entirely

This means the production service worker contains zero dev reload code (verified: 0.44 KB vs 0.66 KB in dev).

Vite client types are declared in `src/vite-env.d.ts` (`/// <reference types="vite/client" />`) to make `import.meta.env` available to TypeScript.

---

## Build Configuration

### vite.config.ts

**Multi-entry build:**
```
Input:
  panel  → src/panel/index.html     → dist/src/panel/index.html + dist/assets/panel-{hash}.js/.css
  service-worker → src/background/service-worker.ts → dist/service-worker.js
```

**Key decisions:**
- Service worker output is named `service-worker.js` (no hash) — required by manifest
- Panel assets use content hash for cache busting
- `public/` folder contents (devtools.html, devtools.js, manifest.json, icons/) are copied to dist/ root

### Build Output (dist/)

```
dist/
├── manifest.json           ← from public/
├── devtools.html           ← from public/
├── devtools.js             ← from public/
├── service-worker.js       ← built from src/background/service-worker.ts
├── icons/                  ← from public/icons/
├── src/panel/index.html    ← built HTML with script/style tags
└── assets/
    ├── panel-{hash}.js     ← bundled React app (~224 KB, ~68 KB gzipped)
    └── panel-{hash}.css    ← bundled Tailwind styles (~19 KB, ~4.5 KB gzipped)
```

### Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | `vite build --watch --mode development` — rebuilds on file changes + auto-reloads extension via WebSocket (dev reload code included) |
| `pnpm build` | `tsc && vite build` — type-check then production build (dev reload code tree-shaken out) |

---

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `react` | ^19.0.0 | UI framework |
| `react-dom` | ^19.0.0 | DOM rendering |
| `zustand` | ^5.0.0 | Lightweight state management (single store, no boilerplate) |
| `graphql` | ^16.10.0 | GraphQL query parsing (available for future schema viewer enhancements) |
| `@types/chrome` | ^0.0.304 | TypeScript types for all Chrome extension APIs |
| `tailwindcss` | ^4.0.0 | Utility-first CSS (dark theme, all inline classes) |
| `vite` | ^6.0.0 | Build tool with multi-entry support |
| `ws` | ^8.20.0 | WebSocket server for dev auto-reload (devDependency) |

---

## Color Scheme & Design Tokens

The UI uses a dark theme built entirely with Tailwind utility classes:

| Element | Tailwind Class | Hex |
|---------|---------------|-----|
| Background | `bg-gray-900` | #111827 |
| Panel backgrounds | `bg-gray-800` | #1f2937 |
| Borders | `border-gray-700` | #374151 |
| Primary text | `text-gray-200` | #e5e7eb |
| Secondary text | `text-gray-500` | #6b7280 |
| JSON keys | `text-purple-400` | #c084fc |
| JSON strings | `text-green-400` | #4ade80 |
| JSON numbers | `text-blue-400` | #60a5fa |
| JSON booleans | `text-yellow-400` | #facc15 |
| GET method | `text-blue-400` | #60a5fa |
| POST method | `text-green-400` | #4ade80 |
| PUT method | `text-yellow-400` | #facc15 |
| DELETE method | `text-red-400` | #f87171 |
| Status 2xx | `text-green-400` | #4ade80 |
| Status 3xx | `text-yellow-400` | #facc15 |
| Status 4xx/5xx | `text-red-400` | #f87171 |
| Active tab | `border-blue-500 text-blue-400` | #3b82f6 |
| GraphQL badge | `bg-purple-900/50 text-purple-300` | |
| Replay badge | `bg-blue-900/50 text-blue-300` | |
| Diff added | `text-green-400 bg-green-900/20` | |
| Diff removed | `text-red-400 bg-red-900/20` | |
| Diff changed | `text-yellow-400 bg-yellow-900/20` | |

---

## Message Passing Protocol

### REPLAY_REQUEST

**Direction:** Panel → Service Worker → Panel

**Request message:**
```json
{
  "type": "REPLAY_REQUEST",
  "payload": {
    "url": "https://api.example.com/graphql",
    "method": "POST",
    "headers": { "Content-Type": "application/json", "Authorization": "Bearer ..." },
    "body": "{\"query\": \"{ user { name } }\"}"
  }
}
```

**Success response:**
```json
{
  "status": 200,
  "statusText": "OK",
  "headers": { "content-type": "application/json" },
  "body": "{\"data\":{\"user\":{\"name\":\"Alice\"}}}",
  "duration": 142
}
```

**Error response:**
```json
{
  "error": "Failed to fetch"
}
```

---

## Development Workflow & Auto-Reload

### Setup

1. `pnpm build` — creates `dist/` with all extension files
2. `chrome://extensions` → Developer Mode → Load unpacked → select `http-lens/dist`
3. `pnpm dev` — starts Vite in watch mode with auto-reload

### How Auto-Reload Works

Chrome extensions have no built-in HMR or hot reload. We built a custom system:

```
┌─────────────────┐     file save     ┌──────────────┐
│   Your Editor   │ ───────────────→  │  Vite Watch  │
└─────────────────┘                   │  (pnpm dev)  │
                                      └──────┬───────┘
                                             │ rebuild completes
                                             ▼
                                      ┌──────────────────┐
                                      │ extensionReload() │
                                      │ Vite Plugin       │
                                      │ (ws://localhost   │
                                      │  :8791)           │
                                      └──────┬───────────┘
                                             │ sends "reload"
                                             ▼ via WebSocket
                                      ┌──────────────────┐
                                      │  Service Worker   │
                                      │  (WS client)     │
                                      │                  │
                                      │  calls chrome.   │
                                      │  runtime.reload()│
                                      └──────────────────┘
                                             │
                                             ▼
                                      Extension reloads.
                                      Requests restored
                                      from chrome.storage
                                      .session
```

**Components:**

1. **Vite Plugin (`extensionReload` in vite.config.ts):**
   - Only activates in watch mode (`--watch` flag)
   - Starts a WebSocket server on port 8791 in `buildStart()`
   - Broadcasts `"reload"` to all connected clients in `closeBundle()` (after each rebuild)
   - Handles port-in-use errors gracefully (silently skips if another instance is running)

2. **Service Worker WebSocket Client (`service-worker.ts`):**
   - Connects to `ws://localhost:8791` on startup
   - On receiving `"reload"` message → calls `chrome.runtime.reload()`
   - Auto-reconnects every 2 seconds if connection drops (handles Vite restarts)
   - Fails silently in production (no WS server running → connection fails → ignored)

3. **Request Persistence (`requestStore.ts` + `chrome.storage.session`):**
   - Every `addRequest()` and `importRequests()` call persists the full request array to `chrome.storage.session`
   - On app mount, `hydrate()` restores requests from session storage
   - `clearRequests()` also clears session storage
   - `chrome.storage.session` survives extension reloads but clears when the browser closes

### Why Not HMR / Vite Dev Server?

Chrome's `chrome.devtools.panels.create()` API **only accepts relative URLs within the extension**. It cannot load `http://localhost:5173/...`. The panel runs inside a Chrome-controlled iframe that restricts origins to the extension itself. This means:

- The panel HTML must be a file inside the extension's directory
- Vite's dev server cannot serve the panel directly
- HMR WebSocket from Vite cannot reach the panel iframe

The `build --watch` + WebSocket reload is the best alternative. The trade-off is a full page reload (~500ms) instead of component-level HMR, but requests are preserved via `chrome.storage.session`.

### Why `base: ""` in Vite Config?

By default, Vite generates absolute asset paths in built HTML:
```html
<script src="/assets/panel-xxx.js"></script>
```

In a Chrome extension, `/` does not resolve to the extension root — it resolves to nothing useful. Setting `base: ""` produces relative paths:
```html
<script src="../../assets/panel-xxx.js"></script>
```

These resolve correctly relative to `dist/src/panel/index.html`.

### Why `devtools.html` Doesn't Show Visible Content?

`devtools.html` is declared as `devtools_page` in the manifest. Chrome loads it as a **hidden background page** when DevTools opens — it's never rendered visually. Its only purpose is to execute JavaScript that calls `chrome.devtools.panels.create()`. Any HTML content in the body is invisible. If the script is missing or fails, no panel tab is created.

---

## Request Persistence (chrome.storage.session)

### Why?

During development, the extension reloads on every file save. Without persistence, all captured network requests would be lost on each reload.

### How It Works

**Storage API:** `chrome.storage.session` — extension-scoped storage that persists across extension reloads but clears when the browser closes. Requires `"storage"` permission in manifest.json.

**Write path (requestStore.ts):**
```
addRequest() / importRequests()
  → set() updates Zustand state
  → persistRequests() writes full requests[] to chrome.storage.session
```

**Read path (App.tsx → requestStore.ts):**
```
App mounts
  → useEffect calls hydrate()
    → chrome.storage.session.get(STORAGE_KEY)
      → if data exists, set({ requests: stored, hydrated: true })
      → if empty, set({ hydrated: true })
```

**Clear path:**
```
clearRequests()
  → persistRequests([]) writes empty array to storage
  → set({ requests: [], selectedId: null, diffIds: null })
```

**Storage key:** `"httplens_requests"` — single key holding the full `NetworkRequest[]` array.

**Size limits:** `chrome.storage.session` has a default quota of ~10MB. For very heavy traffic, requests may eventually hit this limit. The `clearRequests()` action resets storage.

---

## Loading the Extension

### First Time
1. Run `pnpm build`
2. Open `chrome://extensions`
3. Enable "Developer mode" (top-right toggle)
4. Click "Load unpacked"
5. Select the `http-lens/dist` directory
6. Open DevTools (F12) on any web page
7. Click the "HTTP Lens" tab in the DevTools panel bar
8. Navigate or interact with the page — requests appear in real time

### Development
1. Run `pnpm dev` — Vite watches for changes and rebuilds + auto-reloads extension
2. Edit any source file → save → extension reloads automatically
3. Reopen DevTools tab if it was focused during reload → requests are preserved

### Production Build
1. Run `pnpm build` — type-checks with `tsc` then builds with Vite
2. The `dist/` folder is the complete, ready-to-distribute extension

---

## Chrome Extension Technical Gotchas

These are lessons learned during development that are important to know:

### 1. DevTools Panel URLs Must Be Relative
`chrome.devtools.panels.create()` only accepts paths relative to the extension root. Absolute URLs (`http://...`) are silently rejected and no panel is created. This is a Chrome API restriction, not a bug.

### 2. The DevTools Page Is Invisible
`devtools_page` in manifest.json loads a hidden page. Its HTML body is never rendered. It exists purely to run JavaScript (panel registration, event listeners). Don't put UI in `devtools.html`.

### 3. Asset Paths Must Be Relative in Extensions
Unlike web apps where `/path` resolves to the site root, Chrome extensions can't resolve `/` to the extension root. All asset references in HTML must use relative paths (`../../assets/...`).

### 4. Service Workers Have No DOM
The background service worker can't access `document`, `window`, or any DOM APIs. It can use `fetch()`, `WebSocket`, `chrome.*` APIs, and standard JS.

### 5. Service Worker Lifecycle
Chrome may terminate the service worker after ~30 seconds of inactivity. It restarts when an event fires (message, alarm, etc.). The WebSocket reconnect loop in dev mode handles this — if the worker restarts, it reconnects within 2 seconds.

### 6. Cross-Origin Fetch in Service Workers
The background service worker can make `fetch()` calls to any origin without CORS restrictions, **but only if `host_permissions` includes the target origin**. We use `"host_permissions": ["<all_urls>"]` in the manifest to allow replaying requests to any domain. Without this, the service worker's `fetch()` is subject to CORS just like regular pages.

### 7. chrome.storage.session vs chrome.storage.local
- `session` — clears when browser closes, survives extension reloads. Good for dev workflow.
- `local` — persists across browser restarts. We use `session` because network requests are ephemeral.

### 8. Manifest V3 Service Worker Type
If using `"type": "module"` in the manifest's background config, the service worker must use ES module syntax. We omit it and let Vite bundle everything into a single IIFE — simpler and avoids module resolution issues in the extension context.

---

## Known Limitations & Future Work

- **No WebSocket support** — only HTTP requests are captured
- **No request editing before replay** — replays use exact original headers/body (pseudo-headers are filtered)
- **Diff is structural only** — no line-by-line text diff for non-JSON bodies
- **Schema viewer is read-only** — parses introspection responses but doesn't fetch schemas
- **No request body for GET** — `chrome.devtools.network` doesn't provide query params as body
- **Storage quota** — `chrome.storage.session` has ~10MB limit; heavy traffic may hit this
