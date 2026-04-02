import { useRequestStore } from "../stores/requestStore";
import { useFilteredRequests } from "../hooks/useFilter";
import type { NetworkRequest } from "../types";

export default function RequestList() {
  const selectedId = useRequestStore((s) => s.selectedId);
  const selectRequest = useRequestStore((s) => s.selectRequest);
  const diffMode = useRequestStore((s) => s.diffMode);
  const diffIds = useRequestStore((s) => s.diffIds);
  const toggleDiffSelection = useRequestStore((s) => s.toggleDiffSelection);
  const filteredRequests = useFilteredRequests();

  const handleClick = (id: string) => {
    if (diffMode) {
      toggleDiffSelection(id);
    } else {
      selectRequest(id);
    }
  };

  if (filteredRequests.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm p-4 text-center">
        No requests captured yet.
        <br />
        Navigate or interact with the page to see requests.
      </div>
    );
  }

  return (
    <div className="overflow-auto h-full">
      {filteredRequests.map((req) => {
        const isSelected = selectedId === req.id;
        const isDiffSelected =
          diffIds?.[0] === req.id || diffIds?.[1] === req.id;

        return (
          <button
            key={req.id}
            onClick={() => handleClick(req.id)}
            className={`w-full text-left px-3 py-2 border-b border-gray-800 hover:bg-gray-800/50 transition-colors ${
              isSelected && !diffMode ? "bg-gray-800" : ""
            } ${isDiffSelected ? "bg-yellow-900/30 border-l-2 border-l-yellow-500" : ""}`}
          >
            <RequestRow request={req} />
          </button>
        );
      })}
    </div>
  );
}

function RequestRow({ request }: { request: NetworkRequest }) {
  const statusColor =
    request.status < 300
      ? "text-green-400"
      : request.status < 400
        ? "text-yellow-400"
        : "text-red-400";

  const methodColor =
    request.method === "GET"
      ? "text-blue-400"
      : request.method === "POST"
        ? "text-green-400"
        : request.method === "PUT"
          ? "text-yellow-400"
          : request.method === "DELETE"
            ? "text-red-400"
            : "text-gray-400";

  // Extract hostname and path from URL
  let hostname = "";
  let path: string;
  try {
    const url = new URL(request.url);
    hostname = url.hostname;
    path = url.pathname + url.search;
  } catch {
    path = request.url;
  }

  return (
    <div className="text-xs">
      <div className="flex items-center gap-2">
        <span className={`font-mono font-semibold w-12 shrink-0 ${methodColor}`}>
          {request.method}
        </span>
        <span className={`font-mono w-8 shrink-0 ${statusColor}`}>
          {request.status}
        </span>
        <span className="text-gray-300 truncate flex-1 font-mono">{path}</span>
      {request.graphql && (
        <span className="px-1.5 py-0.5 rounded bg-purple-900/50 text-purple-300 text-[10px] shrink-0">
          {request.graphql.operationName || "GQL"}
        </span>
      )}
      {request.isReplay && (
        <span className="px-1.5 py-0.5 rounded bg-blue-900/50 text-blue-300 text-[10px] shrink-0">
          replay
        </span>
      )}
        <span className="text-gray-600 shrink-0">{request.duration}ms</span>
      </div>
      {hostname && (
        <div className="flex items-center gap-2 mt-0.5 pl-[80px]">
          <span className="text-gray-500 font-mono truncate">{hostname}</span>
        </div>
      )}
    </div>
  );
}
