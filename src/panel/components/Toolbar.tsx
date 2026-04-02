import { useCallback, useRef } from "react";
import { useRequestStore } from "../stores/requestStore";
import { exportAsJson, exportAsHar } from "../utils/export";
import { importFile } from "../utils/import";

export default function Toolbar() {
  const requests = useRequestStore((s) => s.requests);
  const clearRequests = useRequestStore((s) => s.clearRequests);
  const importRequests = useRequestStore((s) => s.importRequests);
  const diffMode = useRequestStore((s) => s.diffMode);
  const toggleDiffMode = useRequestStore((s) => s.toggleDiffMode);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImport = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const imported = await importFile(file);
        importRequests(imported);
      } catch (err) {
        console.error("Import failed:", err);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [importRequests]
  );

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700 bg-gray-900">
      <div className="text-sm font-semibold text-gray-200 mr-2">
        HTTP Lens
      </div>
      <span className="text-xs text-gray-500">
        {requests.length} request{requests.length !== 1 ? "s" : ""}
      </span>
      <div className="flex-1" />

      <button
        onClick={toggleDiffMode}
        className={`px-2.5 py-1 text-xs rounded ${
          diffMode
            ? "bg-yellow-600 text-white"
            : "bg-gray-800 text-gray-400 hover:text-gray-200 border border-gray-700"
        }`}
      >
        {diffMode ? "Exit Diff" : "Diff"}
      </button>

      <div className="relative group">
        <button className="px-2.5 py-1 text-xs rounded bg-gray-800 text-gray-400 hover:text-gray-200 border border-gray-700">
          Export
        </button>
        <div className="absolute right-0 top-full mt-1 bg-gray-800 border border-gray-700 rounded shadow-xl hidden group-hover:block z-20 min-w-[120px]">
          <button
            onClick={() => exportAsJson(requests)}
            className="block w-full text-left px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-700"
          >
            Export as JSON
          </button>
          <button
            onClick={() => exportAsHar(requests)}
            className="block w-full text-left px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-700"
          >
            Export as HAR
          </button>
        </div>
      </div>

      <button
        onClick={() => fileInputRef.current?.click()}
        className="px-2.5 py-1 text-xs rounded bg-gray-800 text-gray-400 hover:text-gray-200 border border-gray-700"
      >
        Import
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.har"
        onChange={handleImport}
        className="hidden"
      />

      <button
        onClick={clearRequests}
        className="px-2.5 py-1 text-xs rounded bg-gray-800 text-red-400 hover:text-red-300 border border-gray-700"
      >
        Clear
      </button>
    </div>
  );
}
