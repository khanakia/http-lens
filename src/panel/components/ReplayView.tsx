import { useState, useCallback } from "react";
import type { NetworkRequest } from "../types";
import { replayRequest, type ReplayResponse } from "../utils/replay";
import JsonViewer from "./JsonViewer";

interface ReplayViewProps {
  request: NetworkRequest;
}

export default function ReplayView({ request }: ReplayViewProps) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ReplayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleReplay = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResponse(null);
    try {
      const res = await replayRequest(request);
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Replay failed");
    } finally {
      setLoading(false);
    }
  }, [request]);

  return (
    <div className="p-4 overflow-auto h-full space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={handleReplay}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white text-sm font-medium transition-colors"
        >
          {loading ? "Replaying..." : "Replay Request"}
        </button>
        <span className="text-xs text-gray-500">
          {request.method} {request.url}
        </span>
      </div>

      {error && (
        <div className="bg-red-900/30 border border-red-800 rounded-lg p-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {response && (
        <>
          <section>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Response Info
            </h3>
            <div className="bg-gray-800 rounded-lg p-3 space-y-1 text-sm">
              <div className="flex">
                <span className="text-gray-500 w-24 shrink-0">Status</span>
                <span
                  className={
                    response.status < 400
                      ? "text-green-400"
                      : "text-red-400"
                  }
                >
                  {response.status} {response.statusText}
                </span>
              </div>
              <div className="flex">
                <span className="text-gray-500 w-24 shrink-0">Duration</span>
                <span className="text-gray-200">{response.duration}ms</span>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Response Headers
            </h3>
            <div className="bg-gray-800 rounded-lg p-3">
              <JsonViewer data={response.headers} />
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Response Body
            </h3>
            <div className="bg-gray-800 rounded-lg p-3">
              {(() => {
                try {
                  return <JsonViewer data={JSON.parse(response.body)} />;
                } catch {
                  return (
                    <pre className="text-sm text-gray-300 whitespace-pre-wrap break-all font-mono">
                      {response.body}
                    </pre>
                  );
                }
              })()}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
