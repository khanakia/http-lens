import { useEffect, useState, useCallback, useRef } from "react";
import { useNetworkRequests } from "./hooks/useNetworkRequests";
import { useRequestStore } from "./stores/requestStore";
import { useDiff } from "./hooks/useDiff";
import Toolbar from "./components/Toolbar";
import SearchBar from "./components/SearchBar";
import RequestList from "./components/RequestList";
import RequestDetail from "./components/RequestDetail";
import DiffView from "./components/DiffView";

const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 800;
const DEFAULT_SIDEBAR_WIDTH = 320;

export default function App() {
  const hydrate = useRequestStore((s) => s.hydrate);

  // On mount, restore previously captured requests from chrome.storage.session.
  // This ensures requests survive extension reloads during development.
  // See: stores/requestStore.ts → hydrate() and persistRequests()
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // ── Dev auto-reload ─────────────────────────────────────────────────────
  // Only in dev mode: connect to the Vite extensionReload plugin's WebSocket.
  // When Vite rebuilds → panel reloads → hydrate() restores requests.
  // In production builds, Vite tree-shakes this entire block away.
  // See: docs/DEV-RELOAD.md
  useEffect(() => {
    if (import.meta.env.MODE !== "development") return;
    const ws = new WebSocket("ws://localhost:8791");
    ws.onmessage = (e) => {
      if (e.data === "reload") location.reload();
    };
    ws.onclose = () => {};
    return () => ws.close();
  }, []);

  useNetworkRequests();
  const diffMode = useRequestStore((s) => s.diffMode);
  const { left, right } = useDiff();

  // ── Resizable sidebar ─────────────────────────────────────────────────
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const isDragging = useRef(false);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    document.body.style.cursor = "col-resize";
    // Prevent text selection while dragging
    document.body.style.userSelect = "none";
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const newWidth = Math.min(
        MAX_SIDEBAR_WIDTH,
        Math.max(MIN_SIDEBAR_WIDTH, e.clientX)
      );
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-gray-100">
      <Toolbar />
      <SearchBar />
      <div className="flex flex-1 overflow-hidden">
        <div
          className="shrink-0 border-r border-gray-700 overflow-hidden flex flex-col"
          style={{ width: sidebarWidth }}
        >
          <RequestList />
        </div>
        {/* Drag handle */}
        <div
          onMouseDown={handleMouseDown}
          className="w-1 shrink-0 cursor-col-resize hover:bg-blue-500/50 active:bg-blue-500 transition-colors"
        />
        <div className="flex-1 overflow-hidden">
          {diffMode && left && right && left.id !== right.id ? (
            <DiffView left={left} right={right} />
          ) : (
            <RequestDetail />
          )}
        </div>
      </div>
    </div>
  );
}
