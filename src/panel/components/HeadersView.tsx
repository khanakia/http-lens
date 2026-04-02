import type { NetworkRequest } from "../types";
import JsonViewer from "./JsonViewer";

interface HeadersViewProps {
  request: NetworkRequest;
}

export default function HeadersView({ request }: HeadersViewProps) {
  const reqHeaders = Object.fromEntries(
    request.requestHeaders.map((h) => [h.name, h.value])
  );
  const resHeaders = Object.fromEntries(
    request.responseHeaders.map((h) => [h.name, h.value])
  );

  return (
    <div className="space-y-4 p-4 overflow-auto h-full">
      <section>
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          General
        </h3>
        <div className="bg-gray-800 rounded-lg p-3 space-y-1 text-sm">
          <Row label="URL" value={request.url} />
          <Row label="Method" value={request.method} />
          <Row label="Status" value={`${request.status} ${request.statusText}`} />
          <Row label="Duration" value={`${request.duration}ms`} />
          <Row label="Size" value={formatSize(request.size)} />
          <Row label="MIME Type" value={request.mimeType} />
        </div>
      </section>

      <section>
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          Request Headers
        </h3>
        <div className="bg-gray-800 rounded-lg p-3">
          <JsonViewer data={reqHeaders} />
        </div>
      </section>

      <section>
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          Response Headers
        </h3>
        <div className="bg-gray-800 rounded-lg p-3">
          <JsonViewer data={resHeaders} />
        </div>
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex">
      <span className="text-gray-500 w-24 shrink-0">{label}</span>
      <span className="text-gray-200 break-all">{value}</span>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
