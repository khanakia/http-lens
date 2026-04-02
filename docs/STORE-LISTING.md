# Chrome Web Store Listing

## Name
HTTP Lens

## Short Description (132 chars max)
Network request debugger for HTTP & GraphQL. Replay requests, view as JSON, copy as cURL, diff, filter by domain, export/import.

## Detailed Description

HTTP Lens is a DevTools extension that gives you a better way to inspect, debug, and replay network requests — for both HTTP and GraphQL.

🔍 INSPECT EVERYTHING AS JSON
View request headers, response headers, request body, and response body as collapsible, syntax-highlighted JSON trees. Copy any section with one click.

🔄 REPLAY REQUESTS
Re-send any captured request with one click and see the new response side-by-side — without leaving DevTools.

📋 COPY AS cURL
Export any request as a ready-to-paste cURL command for terminal testing.

⚡ GRAPHQL SUPPORT
Auto-detects GraphQL requests. See operation names, formatted queries, and variables. Browse introspection schemas with a built-in type explorer.

🔎 POWERFUL FILTERING
- Search by URL or GraphQL operation name
- Filter by domain (include or exclude with "-" prefix)
- Filter by HTTP method, status code range, or type (All / GraphQL / REST)

📊 REQUEST DIFFING
Select any two requests and compare them side-by-side. See exactly what changed in headers and bodies — highlighted in green (added), red (removed), and yellow (changed).

💾 EXPORT & IMPORT
Export captured requests as JSON or HAR format. Import them back anytime — great for sharing debug sessions with teammates.

🎯 BUILT FOR DEVELOPERS
- Dark theme designed for DevTools
- Resizable sidebar
- Domain display on every request
- Zero network transfer — all data stays in your browser
- Lightweight: ~93 KB packaged

## Category
Developer Tools

## Language
English

## Tags (up to 5)
network, debugger, graphql, http, devtools

---

## Publishing Steps

1. Go to https://chrome.google.com/webstore/devconsole
2. Sign in with your Google account
3. Pay the $5 one-time developer registration fee (if not done already)
4. Click "New Item"
5. Upload `http-lens-v0.1.0.zip` (in the project root)
6. Fill in the store listing fields using the content above
7. Upload screenshots (see below)
8. Upload icon: use `icon-original.png` (or `public/icons/icon-128.png`)
9. Set visibility: Public
10. Submit for review (typically takes 1-3 business days)

## Required Assets

### Screenshots (at least 1, up to 5)
- Size: 1280x800 or 640x400
- Take these manually by opening the extension in DevTools:
  1. Main view with request list and headers tab
  2. JSON response body with expanded tree
  3. GraphQL view with operation name and query
  4. Diff mode comparing two requests
  5. Search/filter with domain filter active

### Store Icon
- Size: 128x128 PNG
- Use: `public/icons/icon-128.png`

### Promotional Images (optional but recommended)
- Small promo tile: 440x280
- Large promo tile: 920x680
- Marquee: 1400x560

## Updating the Extension

1. Bump version in `public/manifest.json` and `package.json`
2. `pnpm build`
3. `cd dist && zip -r ../http-lens-v{VERSION}.zip .`
4. Go to Chrome Web Store Developer Dashboard
5. Click on HTTP Lens → Package → Upload new package
6. Submit for review
