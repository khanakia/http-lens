# HTTP Lens

A Chrome DevTools extension for debugging HTTP and GraphQL network requests.

![HTTP Lens Icon](public/icons/icon-128.png)

## Features

- **Capture all network requests** — HTTP and GraphQL, with auto-detection of GraphQL operations
- **Request detail views** — headers, request body, response body, raw response — all as formatted, collapsible JSON
- **Copy as JSON** — copy any section with one click
- **Copy as cURL** — export any request as a ready-to-paste cURL command
- **Replay requests** — re-send the exact same request and view the new response
- **GraphQL support** — operation name extraction, query formatting, variables display, introspection schema viewer
- **Search & filter** — by URL, operation name, domain (include/exclude), method, status code, type (All/GraphQL/REST)
- **Request diffing** — select two requests and compare headers and bodies side-by-side
- **Export/Import** — export captured requests as JSON or HAR, import them back
- **Resizable sidebar** — drag to resize the request list panel
- **Domain display** — see which domain each request was made to

## Install

### From Source

```bash
pnpm install
pnpm build
```

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select the `dist` folder
4. Open DevTools (F12) on any page → click the **HTTP Lens** tab

## Development

```bash
pnpm dev
```

This runs Vite in watch mode with auto-reload. Save any file and the extension + panel reload automatically. Captured requests are preserved across reloads via `chrome.storage.session`.

See [docs/DEV-RELOAD.md](docs/DEV-RELOAD.md) for how auto-reload works.

## Tech Stack

- React 19
- TypeScript 5
- Tailwind CSS 4
- Zustand 5
- Vite 6
- Chrome Manifest V3

## Documentation

- [Architecture & Technical Docs](docs/ARCHITECTURE.md) — full project structure, data model, component tree, build config, gotchas
- [Dev Auto-Reload System](docs/DEV-RELOAD.md) — how the WebSocket-based dev reload works

## License

MIT
