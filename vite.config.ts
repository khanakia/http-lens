import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { WebSocketServer } from "ws";

/**
 * Vite Plugin: extensionReload
 *
 * Problem: Chrome extensions have no hot module replacement (HMR). The DevTools
 * panel runs inside a Chrome-controlled iframe that only accepts extension-local
 * URLs, so Vite's dev server can't serve the panel directly.
 *
 * Solution: This plugin starts a WebSocket server during watch mode (`pnpm dev`).
 * Two clients connect to it:
 *   1. The background service worker (service-worker.ts) — calls chrome.runtime.reload()
 *   2. The panel React app (App.tsx) — calls location.reload()
 *
 * After each Vite rebuild completes (closeBundle hook), the plugin broadcasts
 * a "reload" message to all connected clients, triggering both reloads.
 *
 * In production builds (`pnpm build`), the --watch flag is absent so the
 * plugin does nothing — no server is started.
 *
 * Port: 8791 (arbitrary, unlikely to conflict with common dev ports)
 *
 * See: docs/DEV-RELOAD.md for the full explanation.
 */
function extensionReload(): Plugin {
  let wss: InstanceType<typeof WebSocketServer> | null = null;

  // Only activate in watch mode (pnpm dev → "vite build --watch")
  const isWatch = process.argv.includes("--watch");

  return {
    name: "extension-reload",

    // buildStart runs at the beginning of each build cycle.
    // We create the WS server here (once) so it's ready before the first build completes.
    buildStart() {
      if (!isWatch || wss) return;
      try {
        wss = new WebSocketServer({ port: 8791 });
        // Suppress EADDRINUSE errors if another pnpm dev instance is running
        wss.on("error", () => {});
        console.log("Extension reload server on ws://localhost:8791");
      } catch {
        // Port in use — another instance is running, skip silently
      }
    },

    // closeBundle runs after Vite finishes writing all output files to dist/.
    // This is the signal that new code is ready — tell clients to reload.
    closeBundle() {
      if (!wss) return;
      for (const client of wss.clients) {
        client.send("reload");
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), extensionReload()],

  // Use relative paths in built HTML (e.g. "../../assets/panel.js" instead of "/assets/panel.js").
  // Chrome extensions can't resolve absolute "/" paths — the "/" root has no meaning in an
  // extension context. Relative paths resolve correctly from dist/src/panel/index.html
  // up to dist/assets/.
  base: "",

  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        // The React panel app — entry point for the DevTools panel UI
        panel: "src/panel/index.html",
        // The background service worker — handles replay + dev reload
        "service-worker": "src/background/service-worker.ts",
      },
      output: {
        entryFileNames: (chunkInfo) => {
          // Service worker must be at a fixed path (referenced by manifest.json).
          // No content hash — manifest.json can't reference dynamic filenames.
          if (chunkInfo.name === "service-worker") {
            return "service-worker.js";
          }
          // Panel assets get content hashes for cache busting
          return "assets/[name]-[hash].js";
        },
      },
    },
  },
});
